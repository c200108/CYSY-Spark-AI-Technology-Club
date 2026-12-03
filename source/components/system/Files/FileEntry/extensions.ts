import { emulatorCores } from "components/apps/Emulator/config";
import { EDITABLE_IMAGE_FILE_EXTENSIONS, TEXT_EDITORS } from "utils/constants";

type Extension = {
  command?: string;
  icon?: string;
  process: string[];
  type?: string;
};

const types = {
  Application: {
    icon: "executable",
    process: ["BoxedWine", "JSDOS"],
    type: "应用程序",
  },
  AudioPlaylist: {
    icon: "audio",
    process: ["Webamp"],
    type: "音频播放列表",
  },
  ChessGame: {
    icon: "chess",
    process: ["Chess", ...TEXT_EDITORS],
    type: "国际象棋棋谱文件",
  },
  DiscImage: {
    icon: "image",
    process: ["V86"],
    type: "光盘映像文件",
  },
  Emulator: {
    icon: "emulator",
    process: ["Emulator"],
    type: "游戏 ROM 文件",
  },
  Font: {
    icon: "font",
    process: ["OpenType"],
    type: "字体文件",
  },
  FutureSplash: {
    process: ["Ruffle"],
    type: "FutureSplash 文件",
  },
  GraphicsEditor: {
    process: ["Photos", "Paint"],
    type: "图片文件",
  },
  HtmlDocument: {
    process: ["Browser", ...TEXT_EDITORS],
    type: "HTML 文档",
  },
  JsdosBundle: {
    icon: "jsdos",
    process: ["JSDOS", "FileExplorer"],
    type: "DOS 程序包",
  },
  Markdown: {
    icon: "marked",
    process: ["Marked", ...TEXT_EDITORS],
    type: "Markdown 文件",
  },
  MediaPlaylist: {
    process: ["VideoPlayer"],
    type: "媒体播放列表",
  },
  MountableDiscImage: {
    icon: "image",
    process: ["FileExplorer", "V86"],
    type: "光盘映像文件",
  },
  Music: {
    icon: "audio",
    process: ["Webamp", "VideoPlayer"],
  },
  PdfDocument: {
    icon: "pdf",
    process: ["PDF"],
    type: "PDF 文档",
  },
  PythonFile: {
    command: "py",
    icon: "python",
    process: ["Terminal", ...TEXT_EDITORS],
    type: "Python 文件",
  },
  ScreenSaver: {
    process: ["ScreenSaver"],
    type: "屏幕保护程序",
  },
  ShockwaveFlash: {
    process: ["Ruffle"],
    type: "Flash 文件",
  },
  SvgFile: {
    process: ["Photos", ...TEXT_EDITORS],
    type: "SVG 矢量图",
  },
  Tic80: {
    process: ["Tic80"],
    type: "TIC-80 Cartridge",
  },
  WasmFile: {
    command: "wapm",
    icon: "wapm",
    process: ["Terminal"],
    type: "WebAssembly 模块",
  },
  WinampSkin: {
    icon: "audio",
    process: ["Webamp", "FileExplorer"],
    type: "Winamp 皮肤文件",
  },
  WysiwygHtmlDocument: {
    icon: "tinymce",
    process: ["TinyMCE", ...TEXT_EDITORS],
    type: "所见即所得 HTML 文件",
  },
  ZipFile: {
    icon: "compressed",
    process: ["FileExplorer", "BoxedWine", "JSDOS"],
    type: "压缩(zip)文件夹",
  },
};

const extensions: Record<string, Extension> = {
  ".asx": types.AudioPlaylist,
  ".bin": types.DiscImage,
  ".dsk": types.DiscImage,
  ".exe": types.Application,
  ".htm": types.HtmlDocument,
  ".html": types.HtmlDocument,
  ".img": types.DiscImage,
  ".iso": types.MountableDiscImage,
  ".jsdos": types.JsdosBundle,
  ".m3u": types.AudioPlaylist,
  ".m3u8": types.MediaPlaylist,
  ".md": types.Markdown,
  ".mp3": types.Music,
  ".otf": types.Font,
  ".pdf": types.PdfDocument,
  ".pgn": types.ChessGame,
  ".pls": types.AudioPlaylist,
  ".py": types.PythonFile,
  ".rtf": types.WysiwygHtmlDocument,
  ".spl": types.FutureSplash,
  ".svg": types.SvgFile,
  ".swf": types.ShockwaveFlash,
  ".tic": types.Tic80,
  ".ttf": types.Font,
  ".wasm": types.WasmFile,
  ".whtml": types.WysiwygHtmlDocument,
  ".woff": types.Font,
  ".wsz": types.WinampSkin,
  ".xscr": types.ScreenSaver,
  ".zip": types.ZipFile,
};

const addType =
  (type: Extension) =>
  (extension: string): void => {
    if (type.process) {
      if (extensions[extension]) {
        extensions[extension].process.push(...type.process);
      } else {
        extensions[extension] = type;
      }
    }
  };

EDITABLE_IMAGE_FILE_EXTENSIONS.forEach(addType(types.GraphicsEditor));

Object.values(emulatorCores).forEach(({ ext }) =>
  ext.forEach(addType(types.Emulator))
);

export default extensions;
