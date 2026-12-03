import Head from "next/head";
import { useCursor } from "components/pages/hooks/useCursor";
import { useFaviconAndTitle } from "components/pages/hooks/useFaviconAndTitle";
import desktopIcons from "public/.index/desktopIcons.json";
import { HIGH_PRIORITY_ELEMENT, PACKAGE_DATA } from "utils/constants";
import {
  getExtension,
  getMimeType,
  imageSrcs,
  isDynamicIcon,
} from "utils/functions";

const { alias, description } = PACKAGE_DATA;

// 本站正式地址（daedalOS 原本指向作者自己的网站）
const SITE_URL = "https://club.ru6.top";

const PreloadIcons: FC = () => (
  <>
    {desktopIcons.map((icon) => {
      const isSubIcon = icon.includes("/16x16/");
      const dynamicIcon = !isSubIcon && isDynamicIcon(icon);
      const extension = getExtension(icon);

      return (
        <link
          key={icon}
          as="image"
          href={dynamicIcon || isSubIcon ? undefined : icon}
          imageSrcSet={
            dynamicIcon
              ? imageSrcs(icon, 48, extension)
              : isSubIcon
                ? imageSrcs(icon.replace("16x16/", ""), 16, extension)
                : undefined
          }
          rel="preload"
          type={getMimeType(extension)}
          {...HIGH_PRIORITY_ELEMENT}
        />
      );
    })}
  </>
);

const Metadata: FC = () => {
  const { Favicon, title } = useFaviconAndTitle();

  return (
    <Head>
      <title>{title}</title>
      <link href="/favicon.ico" key="static-icon" rel="icon" sizes="any" />
      {Favicon}
      <meta
        content="width=device-width, initial-scale=1, minimum-scale=1, maximum-scale=1, interactive-widget=resizes-content"
        name="viewport"
      />
      <meta content={description} name="description" />
      <meta content={alias} property="og:title" />
      <meta content="website" property="og:type" />
      <meta content={SITE_URL} property="og:url" />
      <meta content={`${SITE_URL}/screenshot.png`} property="og:image" />
      <meta content={description} property="og:description" />
      <link
        href={`${SITE_URL}/rss.xml`}
        rel="alternate"
        title={`RSS Feed for ${alias}`}
        type="application/rss+xml"
      />
      <PreloadIcons />
      {useCursor()}
    </Head>
  );
};

export default Metadata;
