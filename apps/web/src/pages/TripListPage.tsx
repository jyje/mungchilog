import { useRef, useState } from "react";
import { ChevronDown, FileJson, ImageIcon, MapPin, MoreVertical, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { useQuery, useQueryClient, useMutation } from "@tanstack/react-query";
import { listTrips, deleteTrip } from "../api";
import { useDialogOpener } from "../hooks/useDialogOpener";
import { usePageTitle } from "../hooks/usePageTitle";
import { formatTripPeriod } from "../schedule";
import type { TripSummary } from "../types";
import { MapsScope } from "../components/MapsScope";
import { TripCoverMap } from "../components/TripCoverMap";
import { BuildIdentity } from "../components/system/BuildIdentity";
import { Button } from "../components/ui/button";
import { ButtonGroup } from "../components/ui/button-group";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "../components/ui/dropdown-menu";
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "../components/ui/dialog";

export function TripListPage({ navigate }: { navigate: (path: string) => void }) {
  usePageTitle("내 여행");
  const qc = useQueryClient();
  const [deleting, setDeleting] = useState<TripSummary | null>(null);
  const { setOpener, onCloseAutoFocus } = useDialogOpener();
  const moreButtons = useRef(new Map<string, HTMLButtonElement>());
  const { data: trips, error } = useQuery({
    queryKey: ["trips"],
    queryFn: listTrips,
  });

  const remove = useMutation({
    mutationFn: deleteTrip,
    onSuccess: () => {
      // Its card is about to go, so focus belongs on the page, not the button.
      setOpener(null);
      setDeleting(null);
      return qc.invalidateQueries({ queryKey: ["trips"] });
    },
    onError: () => toast.error("여행을 삭제하지 못했습니다. 잠시 후 다시 시도해주세요."),
  });

  return (
    <MapsScope>
      <div className="page trip-library">
        <header className="trip-library-header">
          <div>
            <h1>내 여행</h1>
            <p className="meta">내가 참여한 여행만 표시됩니다.</p>
          </div>
          <div className="trip-library-actions">
            <ButtonGroup className="trip-new-trip-group">
              <Button asChild className="trip-library-primary trip-new-trip-primary">
                <a href="/new" onClick={(e) => { e.preventDefault(); navigate("/new"); }}>새 여행 만들기</a>
              </Button>
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button size="icon-lg" className="size-11 border-l-primary-foreground/30" aria-label="새 여행 만들기 옵션 더 보기">
                    <ChevronDown aria-hidden="true" />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="trip-actions-menu">
                  <DropdownMenuItem onSelect={() => navigate("/import")}><FileJson aria-hidden="true" /> JSON 가져오기</DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </ButtonGroup>
          </div>
        </header>
        {error && <p className="error" role="alert">{String((error as Error).message ?? error)}</p>}
        {!trips && !error && <p className="meta" role="status">여행을 불러오는 중...</p>}
        {trips && trips.length === 0 && <p className="empty">아직 참여한 여행이 없습니다. 새 여행을 만들거나 JSON 일정을 가져오세요.</p>}
        <ul className="trip-library-grid" aria-label="여행 목록">
          {trips?.map((trip) => (
            <li key={trip.id} className="trip-library-card">
              <a
                className="trip-library-link"
                href={`/trips/${trip.id}`}
                onClick={(event) => {
                  event.preventDefault();
                  navigate(`/trips/${trip.id}`);
                }}
              >
                <div className="trip-library-visual">
                  {trip.cover?.imageDataUrl ? (
                    <img src={trip.cover.imageDataUrl} alt="" />
                  ) : trip.cover?.spot ? (
                    <TripCoverMap spot={trip.cover.spot} />
                  ) : (
                    <div className="trip-cover-map-fallback">
                      <ImageIcon aria-hidden="true" />
                      대표 화면이 아직 없습니다.
                    </div>
                  )}
                </div>
                <div className="trip-library-card-body">
                  <h2>{trip.title}</h2>
                  <p className="meta">{formatTripPeriod(trip.startDate, trip.endDate)}</p>
                  {trip.cover?.spot && <p className="trip-library-place"><MapPin aria-hidden="true" /><span className="sr-only">대표 장소: </span>{trip.cover.spot.nameLocal || trip.cover.spot.name}</p>}
                </div>
              </a>
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button ref={(node) => { if (node) moreButtons.current.set(trip.id, node); else moreButtons.current.delete(trip.id); }} type="button" variant="ghost" size="icon-lg" className="trip-library-more" aria-label={`${trip.title} 더보기`} title={`${trip.title} 더보기`}>
                    <MoreVertical aria-hidden="true" />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="trip-actions-menu">
                  <DropdownMenuItem variant="destructive" onSelect={() => { setOpener(moreButtons.current.get(trip.id) ?? null); setDeleting(trip); }}>
                    <Trash2 aria-hidden="true" /> 삭제
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </li>
          ))}
        </ul>
        <Dialog open={deleting !== null} onOpenChange={(open) => { if (!open && !remove.isPending) setDeleting(null); }}>
          <DialogContent onCloseAutoFocus={onCloseAutoFocus}>
            <DialogHeader>
              <DialogTitle>{deleting?.title} 여행을 삭제할까요?</DialogTitle>
              <DialogDescription>삭제한 여행과 일정은 복구할 수 없습니다.</DialogDescription>
            </DialogHeader>
            <DialogFooter>
              <DialogClose asChild><Button type="button" variant="outline" className="min-h-11" disabled={remove.isPending}>취소</Button></DialogClose>
              <Button type="button" variant="destructive" className="min-h-11" disabled={remove.isPending} onClick={() => deleting && remove.mutate(deleting.id)}>
                {remove.isPending ? "삭제 중..." : "삭제"}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
        <BuildIdentity />
      </div>
    </MapsScope>
  );
}
