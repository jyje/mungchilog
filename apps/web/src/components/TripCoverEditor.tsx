import { useEffect, useState } from "react";
import type { Trip, Spot } from "../types";
import { MAX_COVER_IMAGE_BYTES } from "../types";
import { Button } from "./ui/button";
import { Input } from "./ui/input";
import { NativeSelect, NativeSelectOption } from "./ui/native-select";

const ACCEPTED_IMAGE_TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);

function allSpots(trip: Trip): Array<{ date: string; spot: Spot }> {
  // Accommodations float to the top - they're usually the most
  // recognizable, "this is our trip" photo, so surfacing them saves a
  // scroll through every date to find one. Selection itself stays fully
  // manual either way.
  return trip.days
    .flatMap((day) => day.spots.map((spot) => ({ date: day.date, spot })))
    .sort((a, b) => Number(b.spot.isAccommodation) - Number(a.spot.isAccommodation) || a.date.localeCompare(b.date) || a.spot.order - b.spot.order);
}

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("이미지 파일을 읽지 못했습니다."));
    reader.onload = () => (typeof reader.result === "string" ? resolve(reader.result) : reject(new Error("이미지 파일을 읽지 못했습니다.")));
    reader.readAsDataURL(file);
  });
}

export function TripCoverEditor({
  trip,
  onSave,
  onSaved,
  onDirtyChange,
  saving,
}: {
  trip: Trip;
  onSave: (trip: Trip) => void;
  onSaved: () => void;
  onDirtyChange: (spotId: string, imageDataUrl: string) => void;
  saving: boolean;
}) {
  const [spotId, setSpotId] = useState(trip.cover?.spotId ?? "");
  const [imageDataUrl, setImageDataUrl] = useState(trip.cover?.imageDataUrl ?? "");
  const [imageError, setImageError] = useState<string | null>(null);
  const spots = allSpots(trip);

  useEffect(() => {
    onDirtyChange(spotId, imageDataUrl);
  }, [imageDataUrl, onDirtyChange, spotId]);

  async function chooseImage(file: File | undefined) {
    if (!file) return;
    setImageError(null);
    if (!ACCEPTED_IMAGE_TYPES.has(file.type)) {
      setImageError("JPEG, PNG 또는 WebP 이미지만 사용할 수 있습니다.");
      return;
    }
    if (file.size > MAX_COVER_IMAGE_BYTES) {
      setImageError("이미지 크기는 2 MiB 이하여야 합니다.");
      return;
    }

    try {
      setImageDataUrl(await readFileAsDataUrl(file));
    } catch (error) {
      setImageError(error instanceof Error ? error.message : "이미지 파일을 읽지 못했습니다.");
    }
  }

  function saveCover() {
    const cover = spotId || imageDataUrl ? { ...(spotId ? { spotId } : {}), ...(imageDataUrl ? { imageDataUrl } : {}) } : null;
    onSave({ ...trip, cover });
    onSaved();
  }

  return (
    <div className="trip-cover-editor">
      <label className="trip-cover-field">
        대표 장소
        <NativeSelect className="w-full [&>select]:min-h-11" value={spotId} onChange={(event) => setSpotId(event.target.value)}>
          <NativeSelectOption value="">선택하지 않음</NativeSelectOption>
          {spots.map(({ date, spot }) => (
            <NativeSelectOption key={spot.id} value={spot.id}>
              {date} - {spot.name}{spot.isAccommodation ? " (숙소)" : ""}
            </NativeSelectOption>
          ))}
        </NativeSelect>
      </label>

      <label className="trip-cover-field">
        대표 이미지
        <Input className="min-h-11" type="file" accept="image/jpeg,image/png,image/webp" onChange={(event) => void chooseImage(event.target.files?.[0])} />
      </label>
      <p className="trip-cover-file-hint">JPEG, PNG 또는 WebP 파일을 선택할 수 있습니다. 최대 2 MiB.</p>
      {imageError && <p className="error">{imageError}</p>}

      {imageDataUrl && (
        <div className="trip-cover-preview">
          <img src={imageDataUrl} alt="선택한 대표 이미지 미리보기" />
          <Button type="button" variant="ghost" onClick={() => setImageDataUrl("")}>이미지 제거</Button>
        </div>
      )}

      <div className="trip-cover-actions">
        <Button type="button" className="min-h-11" onClick={saveCover} disabled={saving}>
          {saving ? "저장 중..." : "대표 화면 저장"}
        </Button>
        {(spotId || imageDataUrl) && (
          <Button
            type="button"
            variant="ghost"
            className="min-h-11"
            disabled={saving}
            onClick={() => {
              setSpotId("");
              setImageDataUrl("");
              onSave({ ...trip, cover: null });
              onSaved();
            }}
          >
            대표 화면 비우기
          </Button>
        )}
      </div>
    </div>
  );
}
