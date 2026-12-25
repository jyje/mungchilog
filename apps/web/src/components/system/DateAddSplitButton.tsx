import { useRef } from "react";
import { ChevronDown } from "lucide-react";
import { Button } from "../ui/button";
import { ButtonGroup } from "../ui/button-group";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "../ui/dropdown-menu";

type DateAddSplitButtonProps = {
  onAddDay: () => void;
  onOpenDateAdd: () => void;
};

/** Shared split-button treatment for the default and custom date actions. */
export function DateAddSplitButton({ onAddDay, onOpenDateAdd }: DateAddSplitButtonProps) {
  // The menu hands focus back to its trigger as it closes, which would pull it
  // out of the date field that choosing an item has just opened.
  const openedDateField = useRef(false);

  return (
    <ButtonGroup role="group" aria-label="날짜 추가" className="shrink-0">
      <Button type="button" variant="outline" size="lg" className="min-h-11" onClick={onAddDay}>
        + 날짜
      </Button>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button
            type="button"
            variant="outline"
            size="icon-lg"
            className="min-h-11 min-w-11"
            aria-label="특정 날짜 추가"
          >
            <ChevronDown aria-hidden="true" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent
          align="start"
          className="date-add-split-menu"
          onCloseAutoFocus={(event) => {
            if (openedDateField.current) event.preventDefault();
            openedDateField.current = false;
          }}
        >
          <DropdownMenuItem onSelect={() => { openedDateField.current = true; onOpenDateAdd(); }}>특정 날짜 선택</DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </ButtonGroup>
  );
}
