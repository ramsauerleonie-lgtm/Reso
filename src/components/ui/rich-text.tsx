import { Fragment } from "react";
import { parseRichText, type Block, type Inline } from "@/lib/rich-text/parse";
import { cn } from "@/lib/utils";

/**
 * Darstellung formatierter CMS-Texte – ausschließlich als React-Elemente, nie als HTML.
 * `imageSrc` liefert die (rechtegeprüfte) Adresse eines Bildes; ohne sie entfallen Bilder.
 */
export function RichText({
  text,
  className,
  imageSrc,
}: {
  text: string | null | undefined;
  className?: string;
  imageSrc?: (assetId: string) => string;
}) {
  const blocks = parseRichText(text);
  if (blocks.length === 0) return null;
  return (
    <div className={cn("flex flex-col gap-3 text-base leading-relaxed text-body", className)}>
      {blocks.map((block, i) => (
        <BlockView key={i} block={block} imageSrc={imageSrc} />
      ))}
    </div>
  );
}

function BlockView({ block, imageSrc }: { block: Block; imageSrc?: (assetId: string) => string }) {
  switch (block.type) {
    case "heading":
      return block.level === 2 ? (
        <h2 className="mt-2 text-h3 text-foreground">
          <InlineView nodes={block.children} />
        </h2>
      ) : (
        <h3 className="mt-1 text-base font-semibold text-foreground">
          <InlineView nodes={block.children} />
        </h3>
      );
    case "paragraph":
      return (
        <p>
          <InlineView nodes={block.children} />
        </p>
      );
    case "list": {
      const items = block.items.map((item, i) => (
        <li key={i}>
          <InlineView nodes={item} />
        </li>
      ));
      return block.ordered ? (
        <ol className="list-decimal pl-6">{items}</ol>
      ) : (
        <ul className="list-disc pl-6">{items}</ul>
      );
    }
    case "image":
      return imageSrc ? (
        // eslint-disable-next-line @next/next/no-img-element -- signierte, kurzlebige Adresse über /api/files
        <img
          src={imageSrc(block.assetId)}
          alt={block.alt}
          loading="lazy"
          className="max-h-[28rem] w-auto max-w-full rounded-lg border border-border object-contain"
        />
      ) : null;
  }
}

function InlineView({ nodes }: { nodes: Inline[] }) {
  return (
    <>
      {nodes.map((node, i) => {
        switch (node.type) {
          case "text":
            return <Fragment key={i}>{node.text}</Fragment>;
          case "br":
            return <br key={i} />;
          case "strong":
            return (
              <strong key={i} className="font-semibold text-foreground">
                <InlineView nodes={node.children} />
              </strong>
            );
          case "em":
            return (
              <em key={i}>
                <InlineView nodes={node.children} />
              </em>
            );
          case "link":
            return (
              <a
                key={i}
                href={node.href}
                target="_blank"
                rel="noopener noreferrer nofollow"
                className="text-foreground underline underline-offset-4"
              >
                <InlineView nodes={node.children} />
              </a>
            );
        }
      })}
    </>
  );
}

/** Adresse eines Bildes aus einem Lerninhalt (Rechteprüfung über den Inhalt). */
export function contentImageSrc(contentId: string) {
  return (assetId: string) => `/api/files/${assetId}?type=image&content=${contentId}`;
}
