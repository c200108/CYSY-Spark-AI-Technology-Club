import { useMenuActions } from "contexts/menu";
import { type ContextMenuCapture } from "contexts/menu/useMenuContextState";
import { writeTextToClipboard } from "utils/functions";

const useAddressBarContextMenu = (address: string): ContextMenuCapture => {
  const { contextMenu } = useMenuActions();

  return contextMenu(() => [
    {
      action: () => writeTextToClipboard(address),
      label: "复制地址",
    },
  ]);
};

export default useAddressBarContextMenu;
