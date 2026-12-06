import type { ReactNode } from "react";
import { useNavigate } from "react-router-dom";
import type { SourceRef } from "../lib/types";
import { useStory } from "../state/story";
import { SourceChip } from "./SourceChip";
import type { ChipSource } from "./SourceChip";

/** The address of the source view for one passage of one paper. */
// eslint-disable-next-line react-refresh/only-export-components
export function sourcePath(source: SourceRef): string {
  return `/home/source/${encodeURIComponent(source.paperId)}/${encodeURIComponent(source.passageId)}`;
}

/** On the tour, tapping a source on the summary is step 3 done. The paper it opens is step 4. */
const SUMMARY_STEP = 3;

type ChipsProps = {
  cites: ChipSource[];
  /** What the line is about, for the spoken label. */
  about: string;
  label?: string;
  showName?: boolean;
  /** True on the one chip the guided tour points at. */
  tourTarget?: boolean;
  /** Open the paper unfolded, for a chip that promises the whole paper. */
  whole?: boolean;
  /** Draw a whole tappable row with this value in bold, in place of a chip after a line. */
  row?: ReactNode;
  /** Larger type for a row. */
  large?: boolean;
};

/** The one chip after a line. It opens the paper at the cited line. */
export function Chips({ cites, about, label, showName, tourTarget = false, whole = false, row, large }: ChipsProps) {
  const navigate = useNavigate();
  const { state, actions } = useStory();
  const onTourStep = state.tourStep === SUMMARY_STEP;
  return (
    <SourceChip
      cites={cites}
      about={about}
      label={label}
      showName={showName}
      row={row}
      large={large}
      tourTarget={tourTarget && onTourStep ? SUMMARY_STEP : undefined}
      onOpen={(source) => {
        if (onTourStep) actions.setTourStep(SUMMARY_STEP + 1);
        navigate(sourcePath(source), whole ? { state: { whole: true } } : undefined);
      }}
    />
  );
}
