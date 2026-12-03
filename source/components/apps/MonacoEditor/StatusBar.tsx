import { basename, dirname } from "path";
import { useEffect, useState } from "react";
import { getSaveFileInfo } from "components/apps/MonacoEditor/functions";
import {
  ErrorIcon,
  InfoIcon,
  SaveIcon,
  WarningIcon,
} from "components/apps/MonacoEditor/Icons";
import {
  isPrettyLanguage,
  type PrettierError,
  prettyPrint,
} from "components/apps/MonacoEditor/language";
import StyledNotifications from "components/apps/MonacoEditor/StyledNotifications";
import StyledStatusBar from "components/apps/MonacoEditor/StyledStatusBar";
import { type Model } from "components/apps/MonacoEditor/types";
import { type ComponentProcessProps } from "components/system/Apps/RenderComponent";
import useTitle from "components/system/Window/useTitle";
import { useFileSystemActions } from "contexts/fileSystem";
import { useProcess } from "contexts/process";
import Button from "styles/common/Button";
import { MILLISECONDS_IN_SECOND } from "utils/constants";
import { haltEvent, label } from "utils/functions";

type NotificationType = "error" | "info" | "warning";

const StatusBar: FC<ComponentProcessProps> = ({ id }) => {
  const { editor, url } = useProcess(id);
  const { updateFolder, writeFile } = useFileSystemActions();
  const { prependFileToTitle } = useTitle(id);
  const [language, setLanguage] = useState("");
  const [position, setPosition] = useState("第 1 行，第 1 列");
  const [lineCount, setLineCount] = useState(1);
  const [notifications, setNotifications] = useState<
    {
      message: string;
      type: NotificationType;
    }[]
  >([]);
  const addNotification = (message: string, type: NotificationType): void =>
    setNotifications((currentNotifications) => [
      ...currentNotifications,
      { message, type },
    ]);

  useEffect(() => {
    let cleanup: (() => void) | undefined;

    if (notifications.length > 0) {
      const timeoutId = window.setTimeout(() => {
        setNotifications((currentNotifications) =>
          currentNotifications.slice(1)
        );
      }, MILLISECONDS_IN_SECOND * 10);

      cleanup = () => window.clearTimeout(timeoutId);
    }

    return cleanup;
  }, [notifications]);

  useEffect(() => {
    const updatePosition = (): void => {
      const selection = editor?.getSelection();
      const { positionColumn = 0, positionLineNumber = 0 } = selection || {};
      const selectedText = selection
        ? editor?.getModel()?.getValueInRange(selection)
        : "";

      setPosition(
        `第 ${positionLineNumber} 行，第 ${positionColumn} 列${
          selectedText ? ` （已选 ${selectedText.length} 个字符）` : ""
        }`
      );
    };
    const updateLineCount = (): void =>
      setLineCount(editor?.getModel()?.getLineCount() || 0);
    const updateModel = (): void => {
      const model = editor?.getModel() as Model;
      const modelLanguage = model?.getLanguageId();

      if (modelLanguage) {
        setLanguage(
          window.monaco?.languages
            .getLanguages()
            .reduce(
              (alias, { aliases, id: languageId }) =>
                languageId === modelLanguage ? aliases?.[0] || alias : alias,
              modelLanguage
            )
        );
      }

      updateLineCount();
      updatePosition();
    };

    editor?.onDidChangeModelContent(updateLineCount);
    editor?.onDidChangeCursorPosition(updatePosition);
    editor?.onDidChangeModel(updateModel);
  }, [editor]);

  return (
    <StyledStatusBar onContextMenuCapture={haltEvent}>
      {editor && (
        <>
          <ol className="status">
            <li>共 {lineCount} 行</li>
          </ol>
          <ol className="status">
            <li className="clickable save">
              <Button
                onClick={async () => {
                  const [saveUrl, saveData] = getSaveFileInfo(url, editor);

                  if (saveUrl && saveData) {
                    await writeFile(saveUrl, saveData, true);
                    updateFolder(dirname(saveUrl), basename(saveUrl));
                    prependFileToTitle(basename(saveUrl));
                    addNotification("File saved", "info");
                  }
                }}
                {...label("Save")}
              >
                <SaveIcon />
              </Button>
            </li>
            {url && isPrettyLanguage(language) && (
              <li className="clickable">
                <Button
                  className="pretty"
                  onClick={async () => {
                    try {
                      editor.setValue(
                        await prettyPrint(language, editor.getValue())
                      );

                      addNotification("格式化成功", "info");
                    } catch (error) {
                      const { cause, loc, message } = error as PrettierError;

                      addNotification(
                        cause
                          ? `${cause.msg || message}${loc?.start ? ` (${loc.start.line}:${loc.start.column})` : ""}`
                          : message,
                        "error"
                      );
                    }
                  }}
                  {...label(`格式化 ${basename(url)}`)}
                >
                  {"{ }"}
                </Button>
              </li>
            )}
            {position && (
              <li className="clickable">
                <Button
                  onClick={() => {
                    try {
                      editor.focus();

                      const goToLine = editor.getAction(
                        "editor.action.gotoLine"
                      );

                      if (goToLine) goToLine.run();
                    } catch {
                      // Ignore focus issues
                    }
                  }}
                  title="转到行/列"
                >
                  {position}
                </Button>
              </li>
            )}
            {language !== "" && <li>{language}</li>}
          </ol>
          <StyledNotifications aria-live="polite">
            {notifications.map(({ message, type }) => (
              <li key={`${type} ${message}`} className="notification">
                <figure>
                  {type === "error" && <ErrorIcon />}
                  {type === "warning" && <WarningIcon />}
                  {type === "info" && <InfoIcon />}
                  <figcaption>{message}</figcaption>
                </figure>
              </li>
            ))}
          </StyledNotifications>
        </>
      )}
    </StyledStatusBar>
  );
};

export default StatusBar;
