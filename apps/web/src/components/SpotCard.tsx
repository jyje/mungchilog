import { useEffect, useState } from "react";
import { useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { BedDouble, ExternalLink, GripVertical, ListTodo, MoreVertical, Pencil, ShoppingBag, Trash2, TriangleAlert, Utensils, X, type LucideIcon } from "lucide-react";
import { useDialogOpener } from "../hooks/useDialogOpener";
import type { Item, Spot } from "../types";
import { spotScheduleDisplay } from "../schedule";
import { OpeningHours } from "./OpeningHours";
import { SpotForm, type SpotFormValues } from "./SpotForm";
import { MarkdownView } from "./MarkdownView";
import { Button } from "./ui/button";
import { Checkbox } from "./ui/checkbox";
import { Input } from "./ui/input";
import { NativeSelect, NativeSelectOption } from "./ui/native-select";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "./ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "./ui/dropdown-menu";

const KIND_LABEL: Record<Item["kind"], string> = { buy: "살 것", eat: "먹을 것", todo: "할 일" };
const KIND_ICON: Record<Item["kind"], LucideIcon> = { buy: ShoppingBag, eat: Utensils, todo: ListTodo };

function googleMapsUrl(spot: Spot) {
  if (spot.placeId) {
    return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(spot.name)}&query_place_id=${encodeURIComponent(spot.placeId)}`;
  }
  if (spot.lat != null && spot.lng != null) {
    return `https://www.google.com/maps/search/?api=1&query=${spot.lat},${spot.lng}`;
  }
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(spot.name)}`;
}

function AddItemForm({ active, onAdd, onCancel }: { active: boolean; onAdd: (item: Omit<Item, "id" | "done">) => void; onCancel: () => void }) {
  const [kind, setKind] = useState<Item["kind"]>("buy");
  const [title, setTitle] = useState("");

  return (
    <li className="add-item-form" hidden={!active} style={{ display: active ? undefined : "none" }}>
      <NativeSelect className="w-full [&>select]:min-h-11" aria-label="항목 종류" value={kind} onChange={(e) => setKind(e.target.value as Item["kind"])}>
        {(Object.keys(KIND_LABEL) as Item["kind"][]).map((k) => (
          <NativeSelectOption key={k} value={k}>
            {KIND_LABEL[k]}
          </NativeSelectOption>
        ))}
      </NativeSelect>
      <Input
        className="min-h-11"
        type="text"
        value={title}
        placeholder="이름"
        aria-label="항목 이름"
        autoFocus
        onChange={(e) => setTitle(e.target.value)}
        onKeyDown={(e) => {
          // Enter and Escape belong to the IME while a Hangul syllable is open.
          if (e.nativeEvent.isComposing) return;
          if (e.key === "Enter" && title.trim()) {
            onAdd({ kind, title: title.trim() });
          }
          if (e.key === "Escape") onCancel();
        }}
      />
      <Button
        type="button"
        variant="default"
        className="min-h-11 flex-1"
        onClick={() => title.trim() && onAdd({ kind, title: title.trim() })}
        disabled={!title.trim()}
      >
        추가
      </Button>
      <Button type="button" variant="ghost" className="min-h-11 flex-1" onClick={onCancel}>
        취소
      </Button>
    </li>
  );
}

function TimelineSchedule({
  spot,
  schedule,
  onEdit,
  mapNumber,
}: {
  spot: Spot;
  schedule: ReturnType<typeof spotScheduleDisplay>;
  /** Omitted outside trip-editing mode: the time then renders as a static,
   * non-interactive label instead of an edit trigger. */
  onEdit?: () => void;
  mapNumber?: number;
}) {
  // A spot can have a start with no end, an end with no start (the
  // departure is fixed, when it begins isn't), both, or - same as
  // before - neither. None of those is a state to nudge the user out of.
  const label = !schedule
    ? `${spot.name} 시각 입력`
    : schedule.start && schedule.end
      ? `${spot.name} ${schedule.start}부터 ${schedule.end}까지 일정 시각 수정`
      : schedule.start
        ? `${spot.name} ${schedule.start} 일정 시각 수정`
        : `${spot.name} ${schedule.end}까지 일정 시각 수정`;
  const timeContent = schedule ? (
    <>
      {schedule.start && <time dateTime={schedule.start} className="timeline-start">{schedule.start}</time>}
      {schedule.end && (
        <time dateTime={schedule.end} className="timeline-end">
          {schedule.start ? schedule.end : `~${schedule.end}`}
        </time>
      )}
    </>
  ) : (
    <span>시간 미정</span>
  );
  return (
    <div className={`timeline-schedule${schedule ? "" : " unscheduled"}`}>
      {onEdit ? (
        <Button type="button" variant="ghost" className="timeline-time" onClick={onEdit} aria-label={label}>
          {timeContent}
        </Button>
      ) : (
        <span className="timeline-time" aria-label={schedule ? label.replace("수정", "표시") : "시간 미정"}>
          {timeContent}
        </span>
      )}
      <span className={`timeline-node${mapNumber != null ? " has-number" : ""}${spot.isAccommodation ? " accommodation" : ""}`} aria-hidden="true">
        {mapNumber != null && <span className="timeline-node-number">{mapNumber}</span>}
      </span>
    </div>
  );
}

export function SpotCard({
  spot,
  onToggleItem,
  onDeleteItem,
  onAddItem,
  onDeleteSpot,
  onEditSpot,
  selected,
  onSelect,
  date,
  timezone = "Asia/Seoul",
  scheduleWarning,
  mapNumber,
  hasNextLeg = false,
  tripEditing,
}: {
  spot: Spot;
  onToggleItem: (itemId: string) => void;
  onDeleteItem: (itemId: string) => void;
  onAddItem: (item: Omit<Item, "id" | "done">) => void;
  onDeleteSpot: () => void;
  onEditSpot: (updates: SpotFormValues) => void;
  selected: boolean;
  onSelect: () => void;
  date: string;
  timezone?: string;
  scheduleWarning?: string;
  mapNumber?: number;
  /** Whether a .leg-row connects this spot to the next one, so the timeline
   * line below its node should continue down to meet that leg's own line
   * instead of stopping short. */
  hasNextLeg?: boolean;
  /** Whether the trip is in its editing mode. Selecting, viewing notes,
   * opening hours, and checking off items stay available either way; every
   * mutating control (reorder, edit/delete, time edit, add/remove items) is
   * gated behind this. */
  tripEditing: boolean;
}) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: spot.id, disabled: !tripEditing });
  const [addingItem, setAddingItem] = useState(false);
  const [editing, setEditing] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [confirmingDeletion, setConfirmingDeletion] = useState(false);
  const { setOpener, onCloseAutoFocus } = useDialogOpener();
  const schedule = spotScheduleDisplay(spot);

  // Leaving trip-editing mode must not strand this card's own edit UI open
  // behind now-hidden triggers.
  useEffect(() => {
    if (tripEditing) return;
    setMenuOpen(false);
    setConfirmingDeletion(false);
  }, [tripEditing]);

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.5 : 1,
  };

  const editor = editing ? (
      <div hidden={!tripEditing} style={{ display: tripEditing ? "contents" : "none" }}>
        <TimelineSchedule spot={spot} schedule={schedule} onEdit={() => undefined} mapNumber={mapNumber} />
        <div className="spot-card-surface">
          <span className="drag-handle" aria-hidden>
            <GripVertical className="size-4" />
          </span>
          <div className="spot-body">
            <SpotForm
              initial={spot}
              date={date}
              timezone={timezone}
              submitLabel="저장"
              onSubmit={(updates) => {
                onEditSpot(updates);
                setEditing(false);
              }}
              onCancel={() => setEditing(false)}
            />
          </div>
        </div>
      </div>
  ) : null;

  return (
    <li ref={setNodeRef} style={style} className={`spot-card${selected ? " selected" : ""}${hasNextLeg ? " has-next-leg" : ""}${spot.isAccommodation ? " accommodation" : ""}`}>
      {editor}
      <div hidden={editing && tripEditing} style={{ display: editing && tripEditing ? "none" : "contents" }}>
      <TimelineSchedule spot={spot} schedule={schedule} onEdit={tripEditing ? () => setEditing(true) : undefined} mapNumber={mapNumber} />
      <div className="spot-card-surface">
        {tripEditing && (
          <Button type="button" variant="ghost" size="icon-lg" className="drag-handle" aria-label={`${spot.name} 순서 변경`} {...attributes} {...listeners}>
            <GripVertical aria-hidden="true" />
          </Button>
        )}
        <div className="spot-body">
          <div className="spot-header">
            <Button type="button" variant="ghost" className="spot-select" onClick={onSelect} aria-pressed={selected} aria-label={`${spot.name} 지도에서 보기`}>
              <span className="spot-name-row">
                <span className="spot-name">{spot.name}</span>
                {spot.isAccommodation && <span className="spot-accommodation-badge"><BedDouble aria-hidden="true" /> 숙소</span>}
              </span>
              {spot.nameLocal && <span className="spot-local">{spot.nameLocal}</span>}
            </Button>
            <div className="spot-actions">
              {/* While editing, the link moves into the menu so that turning
                  editing on does not take width from the place name. */}
              {!tripEditing && (
                <Button asChild variant="ghost" size="icon-lg" className="spot-map-link">
                  <a
                    href={googleMapsUrl(spot)}
                    target="_blank"
                    rel="noreferrer"
                    aria-label={`${spot.name} Google 지도에서 열기 (새 창)`}
                    data-place-id={spot.placeId}
                  >
                    <ExternalLink aria-hidden="true" />
                  </a>
                </Button>
              )}
              {tripEditing && (
                <>
                  <DropdownMenu open={menuOpen} onOpenChange={setMenuOpen}>
                    <DropdownMenuTrigger asChild>
                      <Button type="button" variant="ghost" size="icon-lg" className="spot-more" aria-label={`${spot.name} 더보기`} title={`${spot.name} 더보기`} ref={setOpener}>
                        <MoreVertical aria-hidden="true" />
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end" className="spot-context-menu">
                      <DropdownMenuItem onSelect={() => setEditing(true)}><Pencil aria-hidden="true" /> 수정</DropdownMenuItem>
                      <DropdownMenuItem asChild>
                        <a href={googleMapsUrl(spot)} target="_blank" rel="noreferrer">
                          <ExternalLink aria-hidden="true" /> Google 지도에서 열기<span className="sr-only"> (새 창)</span>
                        </a>
                      </DropdownMenuItem>
                      <DropdownMenuSeparator />
                      <DropdownMenuItem variant="destructive" onSelect={() => setConfirmingDeletion(true)}><Trash2 aria-hidden="true" /> 삭제</DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                  <Dialog open={confirmingDeletion} onOpenChange={setConfirmingDeletion}>
                    <DialogContent className="spot-delete-dialog" onCloseAutoFocus={onCloseAutoFocus}>
                      <DialogHeader>
                        <DialogTitle>이 장소와 목록을 삭제할까요?</DialogTitle>
                        <DialogDescription>{spot.name}의 일정과 목록을 삭제합니다. 이 작업은 되돌릴 수 없습니다.</DialogDescription>
                      </DialogHeader>
                      <DialogFooter>
                        <DialogClose asChild><Button type="button" variant="ghost">취소</Button></DialogClose>
                        <Button type="button" variant="destructive" onClick={() => { setConfirmingDeletion(false); onDeleteSpot(); }}>삭제</Button>
                      </DialogFooter>
                    </DialogContent>
                  </Dialog>
                </>
              )}
            </div>
          </div>
          {scheduleWarning && (
            <p className="spot-schedule-warning" role="status">
              <TriangleAlert aria-hidden="true" /> {scheduleWarning}
            </p>
          )}
          {spot.note && <MarkdownView text={spot.note} className="spot-note" />}
          <OpeningHours placeId={spot.placeId} date={date} />
          {(spot.items.length > 0 || addingItem) && (
            <ul className="item-list">
              {spot.items.map((item) => {
                const KindIcon = KIND_ICON[item.kind];
                return (
                <li key={item.id} className="item-row">
                  <label>
                    <Checkbox checked={item.done} onCheckedChange={() => onToggleItem(item.id)} />
                    <KindIcon aria-hidden="true" className="item-kind-icon" />
                    <span className={`item-title${item.done ? " done" : ""}`}>
                      <span className="sr-only">{KIND_LABEL[item.kind]}: </span>
                      {item.title}
                      {item.price != null && <> · <span className="item-price">¥{item.price.toLocaleString()}</span></>}
                    </span>
                  </label>
                  {tripEditing && (
                    <Button type="button" variant="ghost" size="icon-lg" className="item-delete" aria-label={`${item.title} 삭제`} onClick={() => onDeleteItem(item.id)}>
                      <X aria-hidden="true" />
                    </Button>
                  )}
                </li>
                );
              })}
              {addingItem && (
                <AddItemForm
                  active={tripEditing}
                  onAdd={(item) => {
                    onAddItem(item);
                    setAddingItem(false);
                  }}
                  onCancel={() => setAddingItem(false)}
                />
              )}
            </ul>
          )}
          {tripEditing && !addingItem && (
            <Button type="button" variant="outline" className="add-item-button" onClick={() => setAddingItem(true)}>
              + 살 것/먹을 것 추가
            </Button>
          )}
        </div>
      </div>
      </div>
    </li>
  );
}
