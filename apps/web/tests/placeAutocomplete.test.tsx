import { useState } from "react";
import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const fetchAutocompleteSuggestions = vi.fn();
const placesLib = {
  AutocompleteSessionToken: class {},
  AutocompleteSuggestion: { fetchAutocompleteSuggestions },
};
vi.mock("@vis.gl/react-google-maps", () => ({ useMapsLibrary: () => placesLib }));

import { PlaceAutocompleteInput } from "../src/components/PlaceAutocompleteInput";

function suggestion(name: string) {
  return {
    placePrediction: {
      placeId: name,
      text: { text: name },
      toPlace: () => ({ fetchFields: async () => ({ place: { displayName: name, location: { lat: () => 1, lng: () => 2 } } }) }),
    },
  };
}

const onSelect = vi.fn();
function Harness({ initial = "" }: { initial?: string }) {
  const [value, setValue] = useState(initial);
  return (
    <>
      <label htmlFor="place">장소</label>
      <PlaceAutocompleteInput id="place" value={value} onChange={setValue} onSelect={(place) => { onSelect(place); setValue(place.name); }} />
    </>
  );
}

const settle = () => act(async () => { await vi.advanceTimersByTimeAsync(400); });

beforeEach(() => {
  vi.useFakeTimers();
  onSelect.mockClear();
  fetchAutocompleteSuggestions.mockReset().mockResolvedValue({ suggestions: [suggestion("도톤보리"), suggestion("도톤보리 호텔")] });
});
afterEach(() => vi.useRealTimers());

async function openList() {
  render(<Harness />);
  const input = screen.getByRole("combobox", { name: "장소" });
  fireEvent.change(input, { target: { value: "도톤" } });
  await settle();
  expect(screen.getAllByRole("option")).toHaveLength(2);
  return input;
}

describe("place autocomplete keyboard support", () => {
  it("moves through the suggestions with the arrow keys and picks with Enter", async () => {
    const input = await openList();
    expect(input).toHaveAttribute("aria-expanded", "true");
    expect(screen.getByRole("status")).toHaveTextContent("장소 제안 2개");

    fireEvent.keyDown(input, { key: "ArrowDown" });
    fireEvent.keyDown(input, { key: "ArrowDown" });
    const second = screen.getByRole("option", { name: "도톤보리 호텔" });
    expect(second).toHaveAttribute("aria-selected", "true");
    expect(input).toHaveAttribute("aria-activedescendant", second.id);

    fireEvent.keyDown(input, { key: "Enter" });
    await settle();
    expect(onSelect).toHaveBeenCalledWith(expect.objectContaining({ name: "도톤보리 호텔", lat: 1, lng: 2 }));
    expect(screen.queryByRole("listbox")).not.toBeInTheDocument();
  });

  it("leaves the arrow keys to the IME while a syllable is being composed", async () => {
    const input = await openList();
    fireEvent.keyDown(input, { key: "ArrowDown", isComposing: true });
    expect(input).not.toHaveAttribute("aria-activedescendant");
  });

  it("closes only the list on Escape", async () => {
    const pageEscape = vi.fn();
    window.addEventListener("keydown", pageEscape);
    const input = await openList();
    fireEvent.keyDown(input, { key: "Escape" });
    expect(screen.queryByRole("listbox")).not.toBeInTheDocument();
    expect(input).toHaveValue("도톤");
    expect(pageEscape).not.toHaveBeenCalled();
    fireEvent.keyDown(input, { key: "Escape" });
    expect(pageEscape).toHaveBeenCalledOnce();
    window.removeEventListener("keydown", pageEscape);
  });

  it("does not look up a name nobody typed", async () => {
    render(<Harness initial="도쿄역" />);
    await settle();
    expect(fetchAutocompleteSuggestions).not.toHaveBeenCalled();
  });
});
