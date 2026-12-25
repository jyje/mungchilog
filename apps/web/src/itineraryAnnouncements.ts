import type { DndContextProps } from "@dnd-kit/core";
import type { Spot } from "./types";

/** Korean replacements for dnd-kit's built-in English, id-based messages. */
export function itineraryDndAccessibility(spots: Spot[]): NonNullable<DndContextProps["accessibility"]> {
  const name = (id: string | number) => spots.find((spot) => spot.id === id)?.name ?? "장소";
  const position = (id: string | number) => `${spots.length}개 중 ${spots.findIndex((spot) => spot.id === id) + 1}번째`;

  return {
    screenReaderInstructions: {
      draggable: "스페이스 키로 장소를 집고, 위아래 방향키로 옮긴 뒤 다시 스페이스 키로 놓습니다. Esc 키를 누르면 취소합니다.",
    },
    announcements: {
      onDragStart: ({ active }) => `${name(active.id)}, 현재 ${position(active.id)}. 이동을 시작합니다.`,
      onDragOver: ({ active, over }) => (over ? `${name(active.id)}, ${position(over.id)} 위치.` : `${name(active.id)}, 목록 밖입니다.`),
      onDragEnd: ({ active, over }) => (over ? `${name(active.id)}, ${position(over.id)}로 옮겼습니다.` : `${name(active.id)} 이동을 취소했습니다.`),
      onDragCancel: ({ active }) => `${name(active.id)} 이동을 취소했습니다.`,
    },
  };
}
