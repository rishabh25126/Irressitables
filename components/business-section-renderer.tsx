"use client"

import { useMemo } from "react"
import Link from "next/link"
import ReactMarkdown from "react-markdown"
import remarkGfm from "remark-gfm"
import { useQuery } from "@tanstack/react-query"
import {
  Download,
  ExternalLink,
  FileImage,
  FileText,
  Link2,
  ShieldAlert,
} from "lucide-react"

import api from "@/lib/api"
import { cn } from "@/lib/utils"
import {
  type BusinessDocument,
  type BusinessSection,
  SECTION_VISIBILITY_LABELS,
  formatFileSize,
} from "@/lib/business-profile"
import { Button } from "@/components/ui/button"

function isSafeUrl(value?: string) {
  return Boolean(value && value.startsWith("https://"))
}

function SectionDocumentCard({
  document,
  audience,
}: {
  document: BusinessDocument
  audience: "public" | "investor" | "manage"
}) {
  const isImage = document.mimeType.startsWith("image/")
  const { data: assetUrl } = useQuery({
    queryKey: [audience === "public" ? "public-document-url" : "protected-document-url", document.id],
    queryFn: async () => {
      const endpoint =
        audience === "public"
          ? `/documents/${document.id}/public-url`
          : `/documents/${document.id}/download`
      const res = await api.get(endpoint)
      return res.data.data.url as string
    },
    enabled: isImage,
    staleTime: 5 * 60 * 1000,
  })

  const handleOpen = async () => {
    const endpoint =
      audience === "public"
        ? `/documents/${document.id}/public-url`
        : `/documents/${document.id}/download`
    const res = await api.get(endpoint)
    const url = res.data.data.url
    window.open(url, "_blank", "noopener,noreferrer")
  }

  return (
    <div className="rounded-xl border border-border bg-card/60 p-4">
      <div className="flex items-start gap-3">
        <div className="mt-1 text-primary">
          {isImage ? <FileImage className="h-5 w-5" /> : <FileText className="h-5 w-5" />}
        </div>
        <div className="min-w-0 flex-1">
          <p className="font-medium text-foreground">{document.name}</p>
          {document.description ? (
            <p className="mt-1 text-sm text-muted-foreground">
              {document.description}
            </p>
          ) : null}
          <p className="mt-2 text-xs text-muted-foreground">
            {document.category} · {formatFileSize(document.fileSize)}
          </p>
        </div>
        <Button type="button" variant="outline" size="sm" onClick={handleOpen}>
          <Download className="mr-2 h-4 w-4" />
          Open
        </Button>
      </div>
      {isImage && assetUrl ? (
        <div className="mt-4 overflow-hidden rounded-lg border border-border">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={assetUrl}
            alt={document.name}
            className="h-auto max-h-80 w-full object-cover"
          />
        </div>
      ) : null}
    </div>
  )
}

export function BusinessDocumentList({
  documents,
  audience,
  title,
  description,
}: {
  documents: BusinessDocument[]
  audience: "public" | "investor" | "manage"
  title?: string
  description?: string
}) {
  if (!documents.length) {
    return null
  }

  return (
    <section className="gradient-card rounded-xl border border-border p-6">
      {title ? (
        <h2 className="text-lg font-semibold text-foreground">{title}</h2>
      ) : null}
      {description ? (
        <p className="mt-2 text-sm text-muted-foreground">{description}</p>
      ) : null}
      <div className="mt-5 space-y-4">
        {documents.map((document) => (
          <SectionDocumentCard
            key={document.id}
            document={document}
            audience={audience}
          />
        ))}
      </div>
    </section>
  )
}

function RichTextSection({
  markdown,
}: {
  markdown: string
}) {
  return (
    <div className="prose prose-sm max-w-none prose-headings:text-foreground prose-p:text-muted-foreground prose-strong:text-foreground prose-li:text-muted-foreground prose-a:text-primary dark:prose-invert">
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        components={{
          a: ({ href, children }) => {
            const safeHref = typeof href === "string" && isSafeUrl(href) ? href : null
            if (!safeHref) {
              return <span className="text-muted-foreground">{children}</span>
            }
            return (
              <a
                href={safeHref}
                target="_blank"
                rel="noreferrer noopener"
                className="inline-flex items-center gap-1"
              >
                {children}
                <ExternalLink className="h-3.5 w-3.5" />
              </a>
            )
          },
          img: () => null,
        }}
      >
        {markdown || ""}
      </ReactMarkdown>
    </div>
  )
}

export function BusinessSectionRenderer({
  sections,
  audience,
  showVisibilityBadges = false,
}: {
  sections: BusinessSection[]
  audience: "public" | "investor" | "manage"
  showVisibilityBadges?: boolean
}) {
  const visibleSections = useMemo(
    () => sections.filter((section) => section.isEnabled).sort((a, b) => a.sortOrder - b.sortOrder),
    [sections]
  )

  if (!visibleSections.length) {
    return null
  }

  return (
    <div className="space-y-6">
      {visibleSections.map((section) => (
        <section
          key={section.id}
          className="gradient-card rounded-xl border border-border p-6"
        >
          <div className="mb-5 flex items-start justify-between gap-4">
            <div>
              <h2 className="text-lg font-semibold text-foreground">
                {section.title}
              </h2>
              {section.description ? (
                <p className="mt-2 text-sm text-muted-foreground">
                  {section.description}
                </p>
              ) : null}
            </div>
            {showVisibilityBadges ? (
              <span className="rounded-full border border-border px-3 py-1 text-xs text-muted-foreground">
                {SECTION_VISIBILITY_LABELS[section.visibility]}
              </span>
            ) : null}
          </div>

          {section.type === "rich_text" ? (
            <RichTextSection markdown={section.content?.markdown || ""} />
          ) : null}

          {section.type === "metrics_grid" ? (
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
              {(section.content?.items || []).map((item: any, index: number) => (
                <div key={`${section.id}-metric-${index}`} className="rounded-xl border border-border bg-card/50 p-4">
                  <p className="text-sm text-muted-foreground">{item.label}</p>
                  <p className="mt-2 text-xl font-semibold text-foreground">
                    {item.value}
                  </p>
                  {item.helperText ? (
                    <p className="mt-1 text-xs text-muted-foreground">
                      {item.helperText}
                    </p>
                  ) : null}
                </div>
              ))}
            </div>
          ) : null}

          {section.type === "link_list" ? (
            <div className="space-y-3">
              {(section.content?.links || []).map((item: any, index: number) => (
                <Link
                  key={`${section.id}-link-${index}`}
                  href={isSafeUrl(item.url) ? item.url : "#"}
                  target="_blank"
                  rel="noreferrer noopener"
                  className="flex items-center justify-between rounded-xl border border-border bg-card/50 px-4 py-3 text-sm text-foreground transition-colors hover:border-primary/40 hover:text-primary"
                >
                  <span className="inline-flex items-center gap-2">
                    <Link2 className="h-4 w-4" />
                    {item.label}
                  </span>
                  <ExternalLink className="h-4 w-4" />
                </Link>
              ))}
            </div>
          ) : null}

          {section.type === "risk_factors" ? (
            <div className="space-y-3">
              {(section.content?.items || []).map((item: any, index: number) => (
                <div key={`${section.id}-risk-${index}`} className="rounded-xl border border-amber-500/20 bg-amber-500/5 p-4">
                  <div className="flex items-start gap-3">
                    <ShieldAlert className="mt-0.5 h-4 w-4 text-amber-500" />
                    <div>
                      <p className="font-medium text-foreground">{item.title}</p>
                      <p className="mt-1 text-sm text-muted-foreground">
                        {item.description}
                      </p>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          ) : null}

          {section.type === "shareholding" ? (
            <div className="overflow-hidden rounded-xl border border-border">
              <table className="w-full">
                <tbody>
                  {(section.content?.items || []).map((item: any, index: number) => (
                    <tr
                      key={`${section.id}-shareholding-${index}`}
                      className={cn(
                        "border-border bg-card/40",
                        index < (section.content?.items || []).length - 1
                          ? "border-b"
                          : ""
                      )}
                    >
                      <td className="px-4 py-3 text-sm text-muted-foreground">
                        {item.label}
                      </td>
                      <td className="px-4 py-3 text-right font-medium text-foreground">
                        {item.value}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : null}

          {section.type === "corporate_actions" ? (
            <div className="space-y-3">
              {(section.content?.items || []).map((item: any, index: number) => (
                <div key={`${section.id}-corporate-${index}`} className="rounded-xl border border-border bg-card/50 p-4">
                  <div className="flex items-start justify-between gap-4">
                    <p className="font-medium text-foreground">{item.title}</p>
                    {item.date ? (
                      <span className="text-xs text-muted-foreground">{item.date}</span>
                    ) : null}
                  </div>
                  <p className="mt-2 text-sm text-muted-foreground">
                    {item.description}
                  </p>
                </div>
              ))}
            </div>
          ) : null}

          {section.type === "ipo_status" ? (
            <div className="rounded-xl border border-border bg-card/50 p-4">
              <p className="text-sm text-muted-foreground">Status</p>
              <p className="mt-2 text-lg font-semibold text-foreground">
                {section.content?.status || "Not disclosed"}
              </p>
              {section.content?.timeline ? (
                <p className="mt-3 text-sm text-muted-foreground">
                  Timeline: {section.content.timeline}
                </p>
              ) : null}
              {section.content?.notes ? (
                <p className="mt-3 text-sm text-muted-foreground">
                  {section.content.notes}
                </p>
              ) : null}
            </div>
          ) : null}

          {section.type === "financial_table" ? (
            <div className="overflow-x-auto rounded-xl border border-border">
              <table className="min-w-full">
                <thead className="bg-card/60">
                  <tr>
                    {(section.content?.columns || []).map((column: string, index: number) => (
                      <th
                        key={`${section.id}-col-${index}`}
                        className="px-4 py-3 text-left text-xs uppercase tracking-wide text-muted-foreground"
                      >
                        {column}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {(section.content?.rows || []).map((row: string[], rowIndex: number) => (
                    <tr
                      key={`${section.id}-row-${rowIndex}`}
                      className="border-t border-border bg-card/30"
                    >
                      {row.map((cell, cellIndex) => (
                        <td
                          key={`${section.id}-row-${rowIndex}-cell-${cellIndex}`}
                          className="px-4 py-3 text-sm text-foreground"
                        >
                          {cell}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : null}

          {(section.attachments || []).length ? (
            <div className="mt-6 space-y-4">
              {section.attachments.map((document) => (
                <SectionDocumentCard
                  key={document.id}
                  document={document}
                  audience={audience}
                />
              ))}
            </div>
          ) : null}
        </section>
      ))}
    </div>
  )
}
