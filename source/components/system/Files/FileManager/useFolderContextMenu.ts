import { basename, dirname, join } from "path";
import { getIconByFileExtension } from "components/system/Files/FileEntry/functions";
import { type FolderActions } from "components/system/Files/FileManager/useFolder";
import {
  type SortBy,
  type SortByOrder,
} from "components/system/Files/FileManager/useSortBy";
import {
  useFileSystemActions,
  usePasteList,
  useRootFs,
} from "contexts/fileSystem";
import { getMountUrl, isMountedFolder } from "contexts/fileSystem/core";
import { useMenuActions } from "contexts/menu";
import {
  type CaptureTriggerEvent,
  type ContextMenuCapture,
} from "contexts/menu/useMenuContextState";
import { getProcess, useProcessesActions } from "contexts/process";
import {
  useCloseEffect,
  useIconPositions,
  useSessionActions,
  useSortOrder,
  useWallpaperImage,
} from "contexts/session";
import { CLOSE_EFFECT_NAMES } from "utils/closeEffect";
import {
  DEFAULT_WALLPAPER,
  DESKTOP_PATH,
  FOLDER_ICON,
  INDEX_FILE,
  MENU_SEPERATOR,
  MOUNTABLE_EXTENSIONS,
  PICTURES_FOLDER,
  PROCESS_DELIMITER,
} from "utils/constants";
import {
  blobToBuffer,
  generatePrettyTimestamp,
  getExtension,
  isFileSystemMappingSupported,
  isFirefox,
  isGlobalMusicVisualizationRunning,
  isSafari,
  stopGlobalMusicVisualization,
  updateIconPositions,
} from "utils/functions";

const NEW_FOLDER = "新建文件夹";
const NEW_TEXT_DOCUMENT = "新建文本文档.txt";
const NEW_RTF_DOCUMENT = "新建富文本文档.whtml";

const updateSortBy =
  (value: SortBy, defaultIsAscending: boolean) =>
  ([sortBy, isAscending]: SortByOrder): SortByOrder => [
    value,
    sortBy === value ? !isAscending : defaultIsAscending,
  ];

const CAPTURE_FPS = 30;
const MIME_TYPE_VIDEO_WEBM = "video/webm";
const MIME_TYPE_VIDEO_MP4 = "video/mp4";

let currentMediaStream: MediaStream | undefined;
let currentMediaRecorder: MediaRecorder | undefined;

const captureScreen = async ({
  updateFolder,
  writeFile,
}: Pick<
  ReturnType<typeof useFileSystemActions>,
  "updateFolder" | "writeFile"
>): Promise<void> => {
  if (currentMediaRecorder && currentMediaStream) {
    const { active: wasActive } = currentMediaStream;

    try {
      currentMediaStream.getTracks().forEach((track) => track.stop());
    } catch {
      // Ignore errors with MediaRecorder
    }

    currentMediaRecorder = undefined;
    currentMediaStream = undefined;

    if (wasActive) return;
  }

  const isFirefoxOrSafari = isFirefox() || isSafari();
  const displayMediaOptions: DisplayMediaStreamOptions &
    MediaStreamConstraints = {
    // Safari aborts capture when video constraints are applied
    video: isSafari() ? true : { frameRate: CAPTURE_FPS },
    // https://developer.mozilla.org/en-US/docs/Web/API/MediaDevices/getDisplayMedia#browser_compatibility
    ...(!isFirefoxOrSafari && {
      preferCurrentTab: true,
      selfBrowserSurface: "include",
      surfaceSwitching: "include",
      systemAudio: "include",
    }),
  };

  try {
    currentMediaStream =
      await navigator.mediaDevices.getDisplayMedia(displayMediaOptions);
  } catch (error) {
    console.error("无法开始屏幕录制。", error);
    currentMediaStream = undefined;
    return;
  }

  const [currentVideoTrack] = currentMediaStream.getVideoTracks();
  const { height, width } = currentVideoTrack.getSettings();
  const supportsWebm = MediaRecorder.isTypeSupported(MIME_TYPE_VIDEO_WEBM);
  const fileName = `Screen Capture ${generatePrettyTimestamp()}.${
    supportsWebm ? "webm" : "mp4"
  }`;

  currentMediaRecorder = new MediaRecorder(currentMediaStream, {
    bitsPerSecond: height && width ? height * width * CAPTURE_FPS : undefined,
    mimeType: supportsWebm ? MIME_TYPE_VIDEO_WEBM : MIME_TYPE_VIDEO_MP4,
  });

  const capturePath = join(DESKTOP_PATH, fileName);
  const startTime = Date.now();
  const writeCapture = async (capture: Blob): Promise<void> => {
    await writeFile(capturePath, await blobToBuffer(capture));
    updateFolder(DESKTOP_PATH, fileName);
  };

  currentMediaRecorder.start();
  // Without a timeslice, dataavailable fires once with all data on stop
  currentMediaRecorder.addEventListener("dataavailable", async ({ data }) => {
    if (!data?.size) return;

    if (supportsWebm && !isFirefoxOrSafari) {
      const { default: fixWebmDuration } = await import("fix-webm-duration");

      fixWebmDuration(data, Date.now() - startTime, writeCapture);
    } else {
      await writeCapture(data);
    }
  });
};

const useFolderContextMenu = (
  url: string,
  {
    addToFolder,
    newPath,
    pasteToFolder,
    sortByOrder: [[sortBy, isAscending], setSortBy],
  }: FolderActions,
  isDesktop?: boolean,
  isStartMenu?: boolean
): ContextMenuCapture => {
  const { contextMenu } = useMenuActions();
  const { deletePath, exists, mapFs, updateFolder, writeFile } =
    useFileSystemActions();
  const pasteList = usePasteList();
  const rootFs = useRootFs();
  const {
    setCloseEffect,
    setForegroundId,
    setIconPositions,
    setWallpaper: setSessionWallpaper,
    updateRecentFiles,
  } = useSessionActions();
  const closeEffect = useCloseEffect();
  const iconPositions = useIconPositions();
  const [desktopSortOrder] = useSortOrder(DESKTOP_PATH);
  const wallpaperImage = useWallpaperImage();
  const { minimize, open } = useProcessesActions();
  const updateSorting = (
    value: "" | SortBy,
    defaultIsAscending: boolean
  ): void => {
    setIconPositions((currentIconPositions) =>
      Object.fromEntries(
        Object.entries(currentIconPositions).filter(
          ([entryPath]) => dirname(entryPath) !== url
        )
      )
    );
    setSortBy(
      value === ""
        ? ([currentValue]) => [currentValue, defaultIsAscending]
        : updateSortBy(value, defaultIsAscending)
    );
  };
  const uploadWallpaper = (): void => {
    const input = document.createElement("input");

    input.type = "file";
    input.accept = "image/*";
    input.addEventListener("change", async () => {
      const [file] = input.files || [];

      if (!file) return;

      const previousWallpaper = wallpaperImage;
      const uploadedPrefix = `${PICTURES_FOLDER}/desktop-wallpaper-`;
      const newWallpaper = `${uploadedPrefix}${Date.now()}${
        getExtension(file.name).toLowerCase() || ".png"
      }`;

      await writeFile(newWallpaper, await blobToBuffer(file), true);
      updateFolder(PICTURES_FOLDER, basename(newWallpaper));

      if (isGlobalMusicVisualizationRunning()) stopGlobalMusicVisualization();

      setSessionWallpaper(newWallpaper);

      // Only keep the most recent uploaded wallpaper
      if (previousWallpaper.startsWith(uploadedPrefix)) {
        await deletePath(previousWallpaper);
        updateFolder(PICTURES_FOLDER);
      }
    });
    input.click();
  };
  const canCapture =
    isDesktop &&
    typeof window !== "undefined" &&
    typeof navigator?.mediaDevices?.getDisplayMedia === "function" &&
    (window?.MediaRecorder?.isTypeSupported(MIME_TYPE_VIDEO_WEBM) ||
      window?.MediaRecorder?.isTypeSupported(MIME_TYPE_VIDEO_MP4));
  const updateDesktopIconPositions = (
    names: string[],
    event?: CaptureTriggerEvent
  ): void => {
    if (event && isDesktop) {
      const { clientX: x, clientY: y } =
        "TouchEvent" in window && event.nativeEvent instanceof TouchEvent
          ? event.nativeEvent.touches[0]
          : (event.nativeEvent as MouseEvent);

      updateIconPositions(
        DESKTOP_PATH,
        event.target as HTMLElement,
        iconPositions,
        desktopSortOrder,
        { x, y },
        names,
        setIconPositions,
        exists
      );
    }
  };
  const newEntry = async (
    entryName: string,
    data?: Buffer,
    event?: CaptureTriggerEvent
  ): Promise<string> =>
    newPath(entryName, data, "rename", (name) =>
      updateDesktopIconPositions([name], event)
    );

  return contextMenu((event) => {
    const { offsetX, offsetY, target } = (event as React.MouseEvent)
      .nativeEvent;
    const targetElement = target as HTMLElement;

    if (!isDesktop && !isStartMenu && offsetX > targetElement.clientWidth) {
      const SCROLL_BUTTON_HEIGHT = 17;
      const SCROLL_ITERATION_HEIGHT = 44;

      return [
        {
          action: () => {
            let top = 0;

            if (offsetY > targetElement.clientHeight - SCROLL_BUTTON_HEIGHT) {
              top = targetElement.scrollHeight;
            } else if (offsetY > SCROLL_BUTTON_HEIGHT) {
              const scrollBarButtonsHeight = SCROLL_BUTTON_HEIGHT * 2;

              top = Math.round(
                (targetElement.scrollHeight *
                  (offsetY - scrollBarButtonsHeight)) /
                  (targetElement.clientHeight - scrollBarButtonsHeight)
              );
            }

            targetElement.scrollTo({
              behavior: "instant",
              top,
            });
          },
          label: "滚动至此",
        },
        MENU_SEPERATOR,
        {
          action: () => {
            targetElement.scrollTo({
              behavior: "instant",
              top: 0,
            });
          },
          label: "顶部",
        },
        {
          action: () => {
            targetElement.scrollTo({
              behavior: "instant",
              top: targetElement.scrollHeight,
            });
          },
          label: "底部",
        },
        MENU_SEPERATOR,
        {
          action: () => {
            targetElement.scrollBy({
              behavior: "instant",
              top: -targetElement.clientHeight,
            });
          },
          label: "向上翻页",
        },
        {
          action: () => {
            targetElement.scrollBy({
              behavior: "instant",
              top: targetElement.clientHeight,
            });
          },
          label: "向下翻页",
        },
        MENU_SEPERATOR,
        {
          action: () => {
            targetElement.scrollBy({
              behavior: "instant",
              top: -SCROLL_ITERATION_HEIGHT,
            });
          },
          label: "向上滚动",
        },
        {
          action: () => {
            targetElement.scrollBy({
              behavior: "instant",
              top: SCROLL_ITERATION_HEIGHT,
            });
          },
          label: "向下滚动",
        },
      ];
    }

    const ADD_FILE = {
      action: () =>
        addToFolder().then((files) => updateDesktopIconPositions(files, event)),
      label: "添加文件",
    };
    const MAP_DIRECTORY = {
      action: () =>
        mapFs(url)
          .then((mappedFolder) => {
            updateDesktopIconPositions([mappedFolder], event);
            updateFolder(url, mappedFolder);
            open("FileExplorer", { url: join(url, mappedFolder) });
          })
          .catch(() => {
            // Ignore failure to map
          }),
      label: "映射本地文件夹",
    };
    const FS_COMMANDS = [
      ADD_FILE,
      ...(isFileSystemMappingSupported() ? [MAP_DIRECTORY] : []),
    ];
    const isMusicVisualizationRunning = isGlobalMusicVisualizationRunning();
    const mountUrl = getMountUrl(url, rootFs?.mntMap || {});
    const isReadOnly =
      MOUNTABLE_EXTENSIONS.has(getExtension(url)) ||
      (mountUrl && !isMountedFolder(rootFs?.mntMap[mountUrl]));
    const hasCustomOrder =
      isDesktop &&
      Object.keys(iconPositions).some(
        (entryPath) => dirname(entryPath) === url
      );

    return [
      {
        label: "排序方式",
        menu: [
          {
            action: () => updateSorting("name", true),
            label: "名称",
            toggle: !hasCustomOrder && sortBy === "name",
          },
          {
            action: () => updateSorting("size", false),
            label: "大小",
            toggle: !hasCustomOrder && sortBy === "size",
          },
          {
            action: () => updateSorting("type", true),
            label: "项目类型",
            toggle: !hasCustomOrder && sortBy === "type",
          },
          {
            action: () => updateSorting("date", false),
            label: "修改日期",
            toggle: !hasCustomOrder && sortBy === "date",
          },
          ...(hasCustomOrder
            ? []
            : [
                MENU_SEPERATOR,
                {
                  action: () => updateSorting("", true),
                  label: "递增",
                  toggle: isAscending,
                },
                {
                  action: () => updateSorting("", false),
                  label: "递减",
                  toggle: !isAscending,
                },
              ]),
        ],
      },
      { action: () => updateFolder(url), label: "刷新" },
      ...(isDesktop
        ? [
            MENU_SEPERATOR,
            {
              label: "背景",
              menu: [
                ...(isMusicVisualizationRunning
                  ? [
                      {
                        action: stopGlobalMusicVisualization,
                        checked: true,
                        label: "音乐可视化",
                      },
                      MENU_SEPERATOR,
                    ]
                  : []),
                {
                  action: uploadWallpaper,
                  label: "上传图片作为背景…",
                },
                {
                  action: () => {
                    if (isMusicVisualizationRunning) {
                      stopGlobalMusicVisualization();
                    }
                    setSessionWallpaper(DEFAULT_WALLPAPER);
                  },
                  label: "恢复默认背景",
                  toggle: wallpaperImage === DEFAULT_WALLPAPER,
                },
              ],
            },
            {
              label: "窗口关闭特效",
              menu: CLOSE_EFFECT_NAMES.map((effectName) => ({
                action: () => setCloseEffect(effectName),
                label: effectName,
                toggle: closeEffect === effectName,
              })),
            },
            ...(canCapture
              ? [
                  {
                    action: () => captureScreen({ updateFolder, writeFile }),
                    label: currentMediaStream?.active
                      ? "停止屏幕录制"
                      : "屏幕录制",
                  },
                ]
              : []),
          ]
        : []),
      ...(isReadOnly
        ? []
        : [
            MENU_SEPERATOR,
            ...FS_COMMANDS,
            {
              action: () => open("Terminal", { url }),
              label: "在此处打开终端",
            },
            MENU_SEPERATOR,
            {
              action: () => pasteToFolder(event),
              disabled: Object.keys(pasteList).length === 0,
              label: "粘贴",
            },
            MENU_SEPERATOR,
            {
              label: "新建",
              menu: [
                {
                  action: () => newEntry(NEW_FOLDER, undefined, event),
                  icon: FOLDER_ICON,
                  label: "文件夹",
                },
                MENU_SEPERATOR,
                {
                  action: () =>
                    newEntry(NEW_RTF_DOCUMENT, Buffer.from(""), event),
                  icon: getIconByFileExtension(".whtml"),
                  label: "富文本文档",
                },
                {
                  action: () =>
                    newEntry(NEW_TEXT_DOCUMENT, Buffer.from(""), event),
                  icon: getIconByFileExtension(".txt"),
                  label: "文本文档",
                },
              ],
            },
            ...(isDesktop
              ? []
              : [
                  MENU_SEPERATOR,
                  {
                    action: () => {
                      const activePid = `Properties${PROCESS_DELIMITER}${url}`;
                      const activeProcess = getProcess(activePid);

                      if (activeProcess) {
                        if (activeProcess.minimized) minimize(activePid);

                        setForegroundId(activePid);
                      } else {
                        open("Properties", { url });
                      }
                    },
                    label: "属性",
                  },
                ]),
          ]),
      ...(isDesktop
        ? [
            MENU_SEPERATOR,
            {
              action: async () => {
                if (!(await exists(INDEX_FILE))) {
                  const response = await fetch(document.location.href);
                  const buffer = Buffer.from(await response.arrayBuffer());

                  await writeFile(INDEX_FILE, buffer);

                  updateFolder(dirname(INDEX_FILE), basename(INDEX_FILE));
                }

                open("MonacoEditor", { url: INDEX_FILE });
                updateRecentFiles(INDEX_FILE, "MonacoEditor");
              },
              label: "查看网页源代码",
            },
            {
              action: () => open("DevTools", { url: "dom" }),
              label: "检查",
            },
          ]
        : []),
    ];
  });
};

export default useFolderContextMenu;
