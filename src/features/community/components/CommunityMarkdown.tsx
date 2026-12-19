import Markdown from "react-markdown";

export function CommunityMarkdown({ body }: { body: string }) {
  return (
    <div className="max-w-[70ch] space-y-3 break-words text-sm leading-relaxed [&_a]:font-semibold [&_a]:underline [&_blockquote]:border [&_blockquote]:bg-band [&_blockquote]:p-3 [&_h1]:text-lg [&_h1]:font-bold [&_h2]:text-base [&_h2]:font-bold [&_ol]:list-decimal [&_ol]:pl-6 [&_pre]:overflow-x-auto [&_pre]:rounded-md [&_pre]:bg-band [&_pre]:p-3 [&_ul]:list-disc [&_ul]:pl-6">
      <Markdown
        urlTransform={(value, key) => {
          if (key !== "href" || !/^https?:\/\//i.test(value)) return "";
          try {
            const url = new URL(value);
            return url.protocol === "https:" || url.protocol === "http:" ? url.href : "";
          } catch {
            return "";
          }
        }}
        components={{
          a: ({ href, children }) =>
            href ? (
              <a href={href} rel="noopener noreferrer nofollow" target="_blank">
                {children}
              </a>
            ) : (
              <span>{children}</span>
            ),
          img: ({ alt }) => <span>{alt}</span>,
        }}
      >
        {body}
      </Markdown>
    </div>
  );
}
