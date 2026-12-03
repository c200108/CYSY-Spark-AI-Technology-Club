import { DESKTOP_PATH } from "utils/constants";

const plugins = `
  code help image link save wordcount`;

const toolbar = `
  save undo redo | formatselect | bold italic underline | forecolor backcolor |
  alignleft aligncenter alignright | outdent indent | code help`;

export const config = {
  a11y_advanced_options: true,
  base_url: "/Program Files/TinyMCE/",
  branding: false,
  browser_spellcheck: true,
  contextmenu: "",
  draggable_modal: true,
  help_accessibility: false,
  language: "zh_CN",
  image_advtab: true,
  plugins,
  promotion: false,
  suffix: ".min",
  toolbar,
};

export const DEFAULT_SAVE_PATH = `${DESKTOP_PATH}/新建富文本文档.whtml`;
