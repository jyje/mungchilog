import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

const api = vi.hoisted(() => ({ listTrips: vi.fn(), deleteTrip: vi.fn() }));
vi.mock("../src/api", () => api);
vi.mock("../src/components/MapsScope", () => ({ MapsScope: ({ children }: { children: React.ReactNode }) => children }));

import { TooltipProvider } from "../src/components/ui/tooltip";
import { TripListPage } from "../src/pages/TripListPage";
import { formatTripPeriod } from "../src/schedule";
import { itineraryDndAccessibility } from "../src/itineraryAnnouncements";
import type { Spot } from "../src/types";

function renderPage() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(<QueryClientProvider client={client}><TooltipProvider><TripListPage navigate={vi.fn()} /></TooltipProvider></QueryClientProvider>);
}

beforeEach(() => {
  api.listTrips.mockReset().mockResolvedValue([{ id: "t1", title: "오사카 여행", startDate: "2026-10-07", endDate: "2026-10-11", cover: null }]);
  api.deleteTrip.mockReset().mockResolvedValue({ deleted: true });
});

describe("trip library", () => {
  it("names the page and lists each trip with a readable period", async () => {
    renderPage();
    const list = await screen.findByRole("list", { name: "여행 목록" });
    expect(await within(list).findByRole("heading", { name: "오사카 여행" })).toBeInTheDocument();
    expect(list).toHaveTextContent("2026년 10월 7일 – 10월 11일 · 4박 5일");
    expect(document.title).toBe("내 여행 · 뭉치로그");
  });

  it("deletes only after the overflow menu and its confirmation", async () => {
    const user = userEvent.setup();
    renderPage();
    await user.click(await screen.findByRole("button", { name: "오사카 여행 더보기" }));
    await user.click(await screen.findByRole("menuitem", { name: "삭제" }));
    await screen.findByRole("dialog", { name: "오사카 여행 여행을 삭제할까요?" });
    expect(api.deleteTrip).not.toHaveBeenCalled();
    await user.keyboard("{Escape}");
    await waitFor(() => expect(screen.getByRole("button", { name: "오사카 여행 더보기" })).toHaveFocus());
    expect(api.deleteTrip).not.toHaveBeenCalled();

    await user.keyboard("{Enter}");
    await user.click(await screen.findByRole("menuitem", { name: "삭제" }));
    await user.click(within(await screen.findByRole("dialog")).getByRole("button", { name: "삭제" }));
    await waitFor(() => expect(api.deleteTrip.mock.calls[0]?.[0]).toBe("t1"));
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
  });
});

describe("formatTripPeriod", () => {
  it.each([
    ["2026-10-07", "2026-10-07", "2026년 10월 7일 · 당일"],
    ["2026-12-30", "2027-01-02", "2026년 12월 30일 – 2027년 1월 2일 · 3박\u00a04일"],
  ])("%s to %s", (start, end, expected) => expect(formatTripPeriod(start, end)).toBe(expected));
});

describe("drag announcements", () => {
  it("speaks the place name and its position in Korean", () => {
    const spots = [{ id: "a", name: "공항" }, { id: "b", name: "호텔" }] as Spot[];
    const { announcements } = itineraryDndAccessibility(spots);
    const event = { active: { id: "a" }, over: { id: "b" } } as never;
    expect(announcements?.onDragEnd(event)).toBe("공항, 2개 중 2번째로 옮겼습니다.");
  });
});
