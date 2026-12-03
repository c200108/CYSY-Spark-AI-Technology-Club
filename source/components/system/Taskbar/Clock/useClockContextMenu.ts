import { useMenuActions } from "contexts/menu";
import { type ContextMenuCapture } from "contexts/menu/useMenuContextState";
import { useClockSource, useSessionActions } from "contexts/session";

const useClockContextMenu = (
  toggleCalendar: (showCalendar?: boolean) => void
): ContextMenuCapture => {
  const { contextMenu } = useMenuActions();
  const { setClockSource } = useSessionActions();
  const clockSource = useClockSource();

  return contextMenu(() => {
    toggleCalendar(false);

    const isLocal = clockSource === "local";

    return [
      {
        action: () => setClockSource("local"),
        label: "本地时间",
        toggle: isLocal,
      },
      {
        action: () => setClockSource("ntp"),
        label: "服务器时间",
        toggle: !isLocal,
      },
    ];
  });
};

export default useClockContextMenu;
