import { useEffect, useId, useRef, useState } from "react";
import { useMapsLibrary } from "@vis.gl/react-google-maps";
import { Input } from "./ui/input";

export type PlaceSelection = {
  name: string;
  placeId: string;
  lat: number;
  lng: number;
  category?: string;
};

/**
 * Free-text spot-name input backed by the New Places API's Autocomplete
 * (google.maps.places.AutocompleteSuggestion) when it's available, so a
 * spot created from the web form gets a real placeId/lat/lng - the same
 * data /import already carries - instead of staying an unlocatable pin.
 *
 * Degrades to a plain text field whenever the "places" library hasn't
 * loaded (no API key) or a lookup fails (e.g. the server/web key hasn't
 * had Places API (New) unblocked yet, see docs/google-maps-setup.md):
 * onChange still fires so the trip stays fully usable by typed name alone.
 */
export function PlaceAutocompleteInput({
  value,
  onChange,
  onSelect,
  placeholder,
  autoFocus = true,
  id,
  describedBy,
}: {
  value: string;
  onChange: (text: string) => void;
  onSelect: (place: PlaceSelection) => void;
  placeholder?: string;
  autoFocus?: boolean;
  /** Pair with a <Label htmlFor>: wrapping this in a <label> would fold the
   * suggestion text into the field's accessible name. */
  id?: string;
  describedBy?: string;
}) {
  const placesLib = useMapsLibrary("places");
  const [suggestions, setSuggestions] = useState<google.maps.places.AutocompleteSuggestion[]>([]);
  const [open, setOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);
  const listId = useId();
  // Only typing asks for suggestions. Without this, an edit form opened its
  // list on mount, and picking a place looked its own name up again.
  const typed = useRef(false);
  const sessionToken = useRef<google.maps.places.AutocompleteSessionToken | null>(null);
  const debounceTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (!placesLib) return;
    sessionToken.current = new placesLib.AutocompleteSessionToken();
  }, [placesLib]);

  useEffect(() => {
    if (!placesLib || !value.trim() || !typed.current) {
      setSuggestions([]);
      setActiveIndex(-1);
      return;
    }
    if (debounceTimer.current) clearTimeout(debounceTimer.current);
    let stale = false;
    debounceTimer.current = setTimeout(() => {
      placesLib.AutocompleteSuggestion.fetchAutocompleteSuggestions({
        input: value,
        sessionToken: sessionToken.current ?? undefined,
      })
        .then(({ suggestions: results }) => {
          if (stale) return;
          setSuggestions(results ?? []);
          setActiveIndex(-1);
          setOpen((results ?? []).length > 0);
        })
        .catch(() => {
          // Places API (New) may still be blocked for this key - fall back
          // to plain free-text entry rather than surfacing an API error.
          if (!stale) setSuggestions([]);
        });
    }, 300);
    return () => {
      stale = true;
      if (debounceTimer.current) clearTimeout(debounceTimer.current);
    };
  }, [placesLib, value]);

  async function pick(suggestion: google.maps.places.AutocompleteSuggestion) {
    const prediction = suggestion.placePrediction;
    if (!prediction) return;
    typed.current = false;
    setOpen(false);
    setActiveIndex(-1);
    try {
      const { place } = await prediction.toPlace().fetchFields({
        fields: ["displayName", "location", "primaryTypeDisplayName"],
      });
      onSelect({
        name: place.displayName ?? prediction.text.text,
        placeId: prediction.placeId,
        lat: place.location?.lat() ?? 0,
        lng: place.location?.lng() ?? 0,
        category: place.primaryTypeDisplayName ?? undefined,
      });
    } catch {
      // Details fetch failed - still record the placeId/name from the
      // prediction itself so the spot isn't left worse off than free text.
      onSelect({ name: prediction.text.text, placeId: prediction.placeId, lat: 0, lng: 0 });
    }
    setSuggestions([]);
    sessionToken.current = placesLib ? new placesLib.AutocompleteSessionToken() : null;
  }

  const expanded = open && suggestions.length > 0;

  function handleKeyDown(event: React.KeyboardEvent<HTMLInputElement>) {
    // Arrow keys and Enter belong to the IME while a Hangul syllable is open.
    if (!expanded || event.nativeEvent.isComposing) return;
    if (event.key === "ArrowDown") {
      event.preventDefault();
      setActiveIndex((index) => (index + 1) % suggestions.length);
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      setActiveIndex((index) => (index <= 0 ? suggestions.length - 1 : index - 1));
    } else if (event.key === "Enter" && activeIndex >= 0) {
      event.preventDefault();
      void pick(suggestions[activeIndex]);
    } else if (event.key === "Escape") {
      // Closes the list only. The trip page listens on window and would
      // otherwise discard the whole form.
      event.preventDefault();
      event.stopPropagation();
      setOpen(false);
      setActiveIndex(-1);
    }
  }

  return (
    <div className="place-autocomplete">
      <Input
        id={id}
        className="min-h-11"
        type="text"
        role="combobox"
        aria-autocomplete="list"
        aria-expanded={expanded}
        aria-controls={expanded ? listId : undefined}
        aria-activedescendant={expanded && activeIndex >= 0 ? `${listId}-${activeIndex}` : undefined}
        aria-describedby={describedBy}
        autoComplete="off"
        placeholder={placeholder}
        value={value}
        autoFocus={autoFocus}
        onChange={(e) => {
          typed.current = true;
          onChange(e.target.value);
        }}
        onKeyDown={handleKeyDown}
        onFocus={() => suggestions.length > 0 && setOpen(true)}
        onBlur={() => setTimeout(() => setOpen(false), 150)}
      />
      <span className="sr-only" role="status">
        {expanded ? `장소 제안 ${suggestions.length}개. 위아래 방향키로 고르고 Enter 키로 선택합니다.` : ""}
      </span>
      {expanded && (
        <ul className="place-suggestions" id={listId} role="listbox" aria-label="장소 제안">
          {suggestions.map((s, i) => (
            <li
              key={s.placePrediction?.placeId ?? i}
              id={`${listId}-${i}`}
              role="option"
              aria-selected={i === activeIndex}
              ref={i === activeIndex ? (node) => node?.scrollIntoView?.({ block: "nearest" }) : undefined}
              onMouseDown={() => pick(s)}
            >
              {s.placePrediction?.text.text}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
