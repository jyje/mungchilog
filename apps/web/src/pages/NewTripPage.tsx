import { useRef, useState } from "react";
import { ArrowLeft } from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";
import { lookupTimezone, saveTrip } from "../api";
import { MapsScope } from "../components/MapsScope";
import { PlaceAutocompleteInput, type PlaceSelection } from "../components/PlaceAutocompleteInput";
import { DEFAULT_TIMEZONE } from "../types";
import { usePageTitle } from "../hooks/usePageTitle";
import { Button } from "../components/ui/button";
import { Input } from "../components/ui/input";
import { Label } from "../components/ui/label";
import { NativeSelect, NativeSelectOption } from "../components/ui/native-select";

// Full IANA list where the browser supports it (Chrome/Safari 15.4+);
// a short curated fallback everywhere else. Not locked to any one
// destination - see PLAN.md.
const COMMON_TIMEZONES = [
  "Asia/Tokyo",
  "Asia/Seoul",
  "Asia/Taipei",
  "Asia/Shanghai",
  "Asia/Hong_Kong",
  "Asia/Singapore",
  "Asia/Bangkok",
  "Asia/Ho_Chi_Minh",
  "Asia/Manila",
  "Asia/Kolkata",
  "Asia/Dubai",
  "Europe/London",
  "Europe/Paris",
  "Europe/Berlin",
  "Europe/Rome",
  "America/New_York",
  "America/Los_Angeles",
  "America/Chicago",
  "Australia/Sydney",
  "Pacific/Auckland",
  "UTC",
];

function timezoneOptions(): string[] {
  if (typeof Intl.supportedValuesOf === "function") {
    try {
      return Intl.supportedValuesOf("timeZone");
    } catch {
      // fall through
    }
  }
  return COMMON_TIMEZONES;
}

// The other way to get a trip in: a plain form instead of pasting JSON.
// Creates an empty trip (no days yet) and hands off to the day view,
// where "+ 날짜 추가" / "+ 스팟 추가" build it out from there.
export function NewTripPage({ navigate }: { navigate: (path: string) => void }) {
  usePageTitle("새 여행 만들기");
  const qc = useQueryClient();
  const [title, setTitle] = useState("");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [timezone, setTimezone] = useState(DEFAULT_TIMEZONE);
  const [timezoneManuallySelected, setTimezoneManuallySelected] = useState(false);
  const [timezoneMessage, setTimezoneMessage] = useState<string | null>(null);
  const timezoneLookupVersion = useRef(0);
  const [currency, setCurrency] = useState("JPY");
  const [representativePlaceName, setRepresentativePlaceName] = useState("");
  const [representativePlace, setRepresentativePlace] = useState<PlaceSelection | null>(null);
  const [error, setError] = useState<string | null>(null);
  // Named only after a failed submit, so an untouched form is not all red.
  const [checked, setChecked] = useState(false);
  const missing = { title: checked && !title.trim(), startDate: checked && !startDate, endDate: checked && !endDate };
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (!title.trim() || !startDate || !endDate) {
      setChecked(true);
      setError("제목과 시작일·종료일을 입력해주세요.");
      const firstMissing = !title.trim() ? "title" : !startDate ? "startDate" : "endDate";
      (e.currentTarget as HTMLFormElement).querySelector<HTMLElement>(`[name="${firstMissing}"]`)?.focus();
      return;
    }
    setSubmitting(true);
    try {
      const hasRepresentativePlace = representativePlaceName.trim().length > 0;
      const representativeSpot = hasRepresentativePlace
        ? {
            id: crypto.randomUUID(),
            order: 0,
            name: representativePlaceName.trim(),
            ...(representativePlace?.name === representativePlaceName ? {
              placeId: representativePlace.placeId,
              lat: representativePlace.lat,
              lng: representativePlace.lng,
              category: representativePlace.category,
            } : {}),
            bufferMinutes: 10,
            items: [],
            isAccommodation: false,
          }
        : null;
      const { id } = await saveTrip({
        title: title.trim(),
        timezone: timezone.trim() || DEFAULT_TIMEZONE,
        currency: currency.trim() || "JPY",
        startDate,
        endDate,
        days: representativeSpot ? [{ date: startDate, spots: [representativeSpot], legPreferences: [], groups: [] }] : [],
        ...(representativeSpot ? { cover: { spotId: representativeSpot.id } } : {}),
      });
      await qc.invalidateQueries({ queryKey: ["trips"] });
      navigate(`/trips/${id}`);
    } catch (e) {
      setError(String((e as Error).message ?? e));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <MapsScope>
      <div className="page">
      <p>
        <a
          className="back-link"
          href="/trips"
          onClick={(e) => {
            e.preventDefault();
            navigate("/trips");
          }}
        >
          <ArrowLeft aria-hidden="true" /> 내 여행
        </a>
      </p>
      <h1>새 여행 만들기</h1>
      <p className="meta">대표 장소를 선택하면 여행 첫날 일정에 바로 추가합니다. 장소의 시간대를 찾지 못했거나 비워두면 서울 시간(Asia/Seoul)을 사용합니다.</p>
      <form onSubmit={handleSubmit} noValidate>
        <label className="field">
          <span className="field-label">제목</span>
          <Input className="min-h-11" type="text" name="title" required aria-invalid={missing.title} aria-describedby={missing.title ? "new-trip-error" : undefined} value={title} onChange={(e) => setTitle(e.target.value)} placeholder="도쿄·오사카 5박6일" />
        </label>
        <label className="field">
          <span className="field-label">시작일</span>
          <Input className="min-h-11" type="date" name="startDate" required aria-invalid={missing.startDate} aria-describedby={missing.startDate ? "new-trip-error" : undefined} value={startDate} onChange={(e) => setStartDate(e.target.value)} />
        </label>
        <label className="field">
          <span className="field-label">종료일</span>
          <Input className="min-h-11" type="date" name="endDate" required aria-invalid={missing.endDate} aria-describedby={missing.endDate ? "new-trip-error" : undefined} value={endDate} onChange={(e) => setEndDate(e.target.value)} />
        </label>
        <label className="field">
          <span className="field-label">목적지 시간대</span>
          <NativeSelect className="w-full [&>select]:min-h-11" value={timezone} onChange={(e) => { timezoneLookupVersion.current += 1; setTimezone(e.target.value); setTimezoneManuallySelected(true); setTimezoneMessage(null); }}>
            {timezoneOptions().map((tz) => (
              <NativeSelectOption key={tz} value={tz}>
                {tz}
              </NativeSelectOption>
            ))}
          </NativeSelect>
        </label>
        {timezoneMessage && <p className="meta" role="status">{timezoneMessage}</p>}
        <label className="field">
          <span className="field-label">통화</span>
          <Input
            className="min-h-11"
            type="text"
            value={currency}
            onChange={(e) => setCurrency(e.target.value.toUpperCase())}
            placeholder="JPY"
            maxLength={3}
          />
        </label>
        <div className="field">
          <Label htmlFor="representative-place" className="field-label">대표 장소 (선택)</Label>
          <PlaceAutocompleteInput
            id="representative-place"
            value={representativePlaceName}
            autoFocus={false}
            placeholder="여행을 대표할 장소를 검색하세요"
            onChange={(value) => {
              setRepresentativePlaceName(value);
              if (representativePlace && value !== representativePlace.name) setRepresentativePlace(null);
            }}
            onSelect={(place) => {
              setRepresentativePlace(place);
              setRepresentativePlaceName(place.name);
              if (timezoneManuallySelected || !Number.isFinite(place.lat) || !Number.isFinite(place.lng) || (place.lat === 0 && place.lng === 0)) return;
              const lookupVersion = timezoneLookupVersion.current + 1;
              timezoneLookupVersion.current = lookupVersion;
              setTimezoneMessage("대표 장소의 시간대를 확인하는 중...");
              lookupTimezone(place.lat, place.lng, startDate)
                .then(({ timezone: resolvedTimezone }) => {
                  if (timezoneLookupVersion.current !== lookupVersion) return;
                  if (resolvedTimezone) {
                    setTimezone(resolvedTimezone);
                    setTimezoneMessage(`${resolvedTimezone} 시간대로 설정했습니다.`);
                  } else {
                    setTimezone(DEFAULT_TIMEZONE);
                    setTimezoneMessage("시간대를 찾지 못해 서울 시간(Asia/Seoul)을 사용합니다.");
                  }
                })
                .catch(() => {
                  if (timezoneLookupVersion.current !== lookupVersion) return;
                  setTimezone(DEFAULT_TIMEZONE);
                  setTimezoneMessage("시간대를 찾지 못해 서울 시간(Asia/Seoul)을 사용합니다.");
                });
            }}
          />
        </div>
        {error && <p id="new-trip-error" className="error" role="alert">{error}</p>}
        <Button type="submit" className="min-h-11" disabled={submitting}>
          {submitting ? "만드는 중..." : "만들기"}
        </Button>
      </form>
      </div>
    </MapsScope>
  );
}
