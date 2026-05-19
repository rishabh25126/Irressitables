"use client"

import { useEffect, useMemo, useState } from "react"
import { Plus, Trash2, Upload } from "lucide-react"
import { useMutation, useQueryClient } from "@tanstack/react-query"

import api from "@/lib/api"
import {
  type BusinessDocument,
  type BusinessSection,
  type BusinessSectionType,
  type BusinessSectionVisibility,
  SECTION_TYPE_LABELS,
  SECTION_VISIBILITY_LABELS,
} from "@/lib/business-profile"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"

type SectionEditorDialogProps = {
  isOpen: boolean
  onClose: () => void
  businessId: string
  section?: BusinessSection | null
  documents: BusinessDocument[]
  canUploadDocuments: boolean
}

type LinkRow = { label: string; url: string }
type MetricRow = { label: string; value: string; helperText: string }

const DEFAULT_TYPE: BusinessSectionType = "rich_text"
const DEFAULT_VISIBILITY: BusinessSectionVisibility = "public"

function getDefaultContent(type: BusinessSectionType) {
  switch (type) {
    case "rich_text":
      return { markdown: "" }
    case "metrics_grid":
      return { items: [] as MetricRow[] }
    case "link_list":
      return { links: [] as LinkRow[] }
    case "document_list":
      return { documentIds: [] as string[] }
    case "risk_factors":
      return { items: [] }
    case "shareholding":
      return { items: [] }
    case "corporate_actions":
      return { items: [] }
    case "ipo_status":
      return { status: "", timeline: "", notes: "" }
    case "financial_table":
      return { columns: [], rows: [] }
    default:
      return {}
  }
}

function buildInitialForm(section?: BusinessSection | null) {
  if (!section) {
    return {
      title: "",
      description: "",
      type: DEFAULT_TYPE,
      visibility: DEFAULT_VISIBILITY,
      isEnabled: true,
      content: getDefaultContent(DEFAULT_TYPE),
      attachmentIds: [] as string[],
    }
  }

  return {
    title: section.title,
    description: section.description || "",
    type: section.type,
    visibility: section.visibility,
    isEnabled: section.isEnabled,
    content: section.content || getDefaultContent(section.type),
    attachmentIds: section.attachments.map((document) => document.id),
  }
}

export function BusinessSectionEditorDialog({
  isOpen,
  onClose,
  businessId,
  section,
  documents,
  canUploadDocuments,
}: SectionEditorDialogProps) {
  const queryClient = useQueryClient()
  const isEditing = Boolean(section)
  const [form, setForm] = useState(buildInitialForm(section))
  const [jsonDraft, setJsonDraft] = useState("{}")
  const [jsonError, setJsonError] = useState("")
  const [uploadFile, setUploadFile] = useState<File | null>(null)
  const [uploadMeta, setUploadMeta] = useState({
    name: "",
    category: "due-diligence",
    accessLevel: "investor",
    description: "",
  })

  useEffect(() => {
    const next = buildInitialForm(section)
    setForm(next)
    setJsonDraft(JSON.stringify(next.content, null, 2))
    setJsonError("")
    setUploadFile(null)
    setUploadMeta({
      name: "",
      category: "due-diligence",
      accessLevel: "investor",
      description: "",
    })
  }, [section, isOpen])

  const supportsStructuredEditor = useMemo(
    () => ["rich_text", "metrics_grid", "link_list", "document_list"].includes(form.type),
    [form.type]
  )

  const saveSectionMutation = useMutation({
    mutationFn: async () => {
      let payloadContent = form.content
      if (!supportsStructuredEditor) {
        try {
          payloadContent = JSON.parse(jsonDraft)
          setJsonError("")
        } catch {
          setJsonError("Enter valid JSON content.")
          throw new Error("Invalid JSON content")
        }
      }

      const payload = {
        title: form.title,
        description: form.description,
        type: form.type,
        visibility: form.visibility,
        isEnabled: form.isEnabled,
        content: payloadContent,
        attachmentIds: form.attachmentIds,
      }

      if (isEditing && section) {
        await api.patch(`/businesses/${businessId}/sections/${section.id}`, payload)
        return
      }

      await api.post(`/businesses/${businessId}/sections`, payload)
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({
        queryKey: ["manageable-business", businessId],
      })
      onClose()
    },
  })

  const uploadDocumentMutation = useMutation({
    mutationFn: async () => {
      if (!uploadFile) {
        throw new Error("Choose a file before uploading.")
      }

      const body = new FormData()
      body.append("file", uploadFile)
      body.append("name", uploadMeta.name || uploadFile.name)
      body.append("category", uploadMeta.category)
      body.append("accessLevel", uploadMeta.accessLevel)
      body.append("description", uploadMeta.description)
      if (section?.id) {
        body.append("sectionId", section.id)
      }

      const res = await api.post(`/documents/business/${businessId}`, body, {
        headers: {
          "Content-Type": "multipart/form-data",
        },
      })
      return res.data.data.document as BusinessDocument
    },
    onSuccess: async (document) => {
      setForm((current) => ({
        ...current,
        attachmentIds: [...new Set([...current.attachmentIds, document._id])],
      }))
      setUploadFile(null)
      setUploadMeta({
        name: "",
        category: "due-diligence",
        accessLevel: "investor",
        description: "",
      })
      await queryClient.invalidateQueries({
        queryKey: ["manageable-business", businessId],
      })
    },
  })

  const toggleAttachment = (documentId: string) => {
    setForm((current) => {
      const exists = current.attachmentIds.includes(documentId)
      return {
        ...current,
        attachmentIds: exists
          ? current.attachmentIds.filter((id) => id !== documentId)
          : [...current.attachmentIds, documentId],
      }
    })
  }

  const updateMetric = (index: number, key: keyof MetricRow, value: string) => {
    setForm((current) => {
      const items = [...(current.content.items || [])]
      items[index] = { ...items[index], [key]: value }
      return { ...current, content: { items } }
    })
  }

  const updateLink = (index: number, key: keyof LinkRow, value: string) => {
    setForm((current) => {
      const links = [...(current.content.links || [])]
      links[index] = { ...links[index], [key]: value }
      return { ...current, content: { links } }
    })
  }

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-4xl">
        <DialogHeader>
          <DialogTitle>
            {isEditing ? "Edit Section" : "Add Section"}
          </DialogTitle>
          <DialogDescription>
            Configure business-profile content, visibility, and attachments.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-6">
          <div className="grid gap-4 md:grid-cols-2">
            <div>
              <label className="mb-2 block text-sm font-medium text-foreground">
                Title
              </label>
              <Input
                value={form.title}
                onChange={(event) =>
                  setForm((current) => ({ ...current, title: event.target.value }))
                }
              />
            </div>
            <div>
              <label className="mb-2 block text-sm font-medium text-foreground">
                Type
              </label>
              <select
                value={form.type}
                onChange={(event) => {
                  const nextType = event.target.value as BusinessSectionType
                  setForm((current) => ({
                    ...current,
                    type: nextType,
                    content: getDefaultContent(nextType),
                  }))
                  setJsonDraft(JSON.stringify(getDefaultContent(nextType), null, 2))
                }}
                className="h-11 w-full rounded-lg border border-border bg-card px-3 text-sm text-foreground"
              >
                {Object.entries(SECTION_TYPE_LABELS).map(([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            <div>
              <label className="mb-2 block text-sm font-medium text-foreground">
                Visibility
              </label>
              <select
                value={form.visibility}
                onChange={(event) =>
                  setForm((current) => ({
                    ...current,
                    visibility: event.target.value as BusinessSectionVisibility,
                  }))
                }
                className="h-11 w-full rounded-lg border border-border bg-card px-3 text-sm text-foreground"
              >
                {Object.entries(SECTION_VISIBILITY_LABELS).map(([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </select>
            </div>
            <label className="flex items-center gap-3 rounded-lg border border-border px-4 py-3 text-sm text-foreground">
              <input
                type="checkbox"
                checked={form.isEnabled}
                onChange={(event) =>
                  setForm((current) => ({
                    ...current,
                    isEnabled: event.target.checked,
                  }))
                }
              />
              Section enabled
            </label>
          </div>

          <div>
            <label className="mb-2 block text-sm font-medium text-foreground">
              Description
            </label>
            <textarea
              value={form.description}
              onChange={(event) =>
                setForm((current) => ({
                  ...current,
                  description: event.target.value,
                }))
              }
              className="min-h-24 w-full rounded-lg border border-border bg-card px-3 py-2 text-sm text-foreground"
            />
          </div>

          {form.type === "rich_text" ? (
            <div>
              <label className="mb-2 block text-sm font-medium text-foreground">
                Markdown
              </label>
              <textarea
                value={form.content.markdown || ""}
                onChange={(event) =>
                  setForm((current) => ({
                    ...current,
                    content: { markdown: event.target.value },
                  }))
                }
                className="min-h-56 w-full rounded-lg border border-border bg-card px-3 py-2 font-mono text-sm text-foreground"
              />
            </div>
          ) : null}

          {form.type === "metrics_grid" ? (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <label className="text-sm font-medium text-foreground">
                  Metrics
                </label>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() =>
                    setForm((current) => ({
                      ...current,
                      content: {
                        items: [
                          ...(current.content.items || []),
                          { label: "", value: "", helperText: "" },
                        ],
                      },
                    }))
                  }
                >
                  <Plus className="mr-2 h-4 w-4" />
                  Add Metric
                </Button>
              </div>
              {(form.content.items || []).map((item: MetricRow, index: number) => (
                <div key={`metric-${index}`} className="grid gap-3 rounded-lg border border-border p-4 md:grid-cols-3">
                  <Input
                    placeholder="Label"
                    value={item.label}
                    onChange={(event) =>
                      updateMetric(index, "label", event.target.value)
                    }
                  />
                  <Input
                    placeholder="Value"
                    value={item.value}
                    onChange={(event) =>
                      updateMetric(index, "value", event.target.value)
                    }
                  />
                  <div className="flex gap-2">
                    <Input
                      placeholder="Helper text"
                      value={item.helperText}
                      onChange={(event) =>
                        updateMetric(index, "helperText", event.target.value)
                      }
                    />
                    <Button
                      type="button"
                      variant="outline"
                      size="icon"
                      onClick={() =>
                        setForm((current) => ({
                          ...current,
                          content: {
                            items: (current.content.items || []).filter(
                              (_: unknown, itemIndex: number) => itemIndex !== index
                            ),
                          },
                        }))
                      }
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          ) : null}

          {form.type === "link_list" ? (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <label className="text-sm font-medium text-foreground">
                  Links
                </label>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() =>
                    setForm((current) => ({
                      ...current,
                      content: {
                        links: [
                          ...(current.content.links || []),
                          { label: "", url: "https://" },
                        ],
                      },
                    }))
                  }
                >
                  <Plus className="mr-2 h-4 w-4" />
                  Add Link
                </Button>
              </div>
              {(form.content.links || []).map((item: LinkRow, index: number) => (
                <div key={`link-${index}`} className="grid gap-3 rounded-lg border border-border p-4 md:grid-cols-[1fr,1.5fr,auto]">
                  <Input
                    placeholder="Label"
                    value={item.label}
                    onChange={(event) =>
                      updateLink(index, "label", event.target.value)
                    }
                  />
                  <Input
                    placeholder="https://..."
                    value={item.url}
                    onChange={(event) =>
                      updateLink(index, "url", event.target.value)
                    }
                  />
                  <Button
                    type="button"
                    variant="outline"
                    size="icon"
                    onClick={() =>
                      setForm((current) => ({
                        ...current,
                        content: {
                          links: (current.content.links || []).filter(
                            (_: unknown, itemIndex: number) => itemIndex !== index
                          ),
                        },
                      }))
                    }
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
              ))}
            </div>
          ) : null}

          {form.type === "document_list" ? (
            <div className="space-y-3 rounded-lg border border-border p-4">
              <label className="text-sm font-medium text-foreground">
                Attached Documents
              </label>
              <div className="grid gap-3 md:grid-cols-2">
                {documents.map((document) => (
                  <label
                    key={document.id}
                    className="flex items-start gap-3 rounded-lg border border-border bg-card/40 p-3 text-sm text-foreground"
                  >
                    <input
                      type="checkbox"
                      checked={form.attachmentIds.includes(document.id)}
                      onChange={() => toggleAttachment(document.id)}
                    />
                    <span>
                      <span className="block font-medium">{document.name}</span>
                      <span className="block text-xs text-muted-foreground">
                        {document.category} · {document.accessLevel}
                      </span>
                    </span>
                  </label>
                ))}
              </div>
            </div>
          ) : null}

          {!supportsStructuredEditor ? (
            <div>
              <label className="mb-2 block text-sm font-medium text-foreground">
                Advanced Content JSON
              </label>
              <textarea
                value={jsonDraft}
                onChange={(event) => setJsonDraft(event.target.value)}
                className="min-h-56 w-full rounded-lg border border-border bg-card px-3 py-2 font-mono text-sm text-foreground"
              />
              {jsonError ? (
                <p className="mt-2 text-sm text-destructive">{jsonError}</p>
              ) : null}
            </div>
          ) : null}

          <div className="space-y-3 rounded-lg border border-border p-4">
            <label className="text-sm font-medium text-foreground">
              Attachments
            </label>
            <div className="grid gap-3 md:grid-cols-2">
              {documents.map((document) => (
                <label
                  key={`attachment-${document.id}`}
                  className="flex items-start gap-3 rounded-lg border border-border bg-card/40 p-3 text-sm text-foreground"
                >
                  <input
                    type="checkbox"
                    checked={form.attachmentIds.includes(document.id)}
                    onChange={() => toggleAttachment(document.id)}
                  />
                  <span>
                    <span className="block font-medium">{document.name}</span>
                    <span className="block text-xs text-muted-foreground">
                      {document.category} · {document.accessLevel}
                    </span>
                  </span>
                </label>
              ))}
            </div>

            {canUploadDocuments ? (
              <div className="space-y-3 rounded-lg border border-dashed border-border p-4">
                <div className="grid gap-3 md:grid-cols-2">
                  <Input
                    placeholder="Asset name"
                    value={uploadMeta.name}
                    onChange={(event) =>
                      setUploadMeta((current) => ({
                        ...current,
                        name: event.target.value,
                      }))
                    }
                  />
                  <select
                    value={uploadMeta.category}
                    onChange={(event) =>
                      setUploadMeta((current) => ({
                        ...current,
                        category: event.target.value,
                      }))
                    }
                    className="h-11 rounded-lg border border-border bg-card px-3 text-sm text-foreground"
                  >
                    <option value="legal">Legal</option>
                    <option value="financial">Financial</option>
                    <option value="due-diligence">Due Diligence</option>
                    <option value="compliance">Compliance</option>
                    <option value="pitch-deck">Pitch Deck</option>
                  </select>
                </div>
                <div className="grid gap-3 md:grid-cols-2">
                  <select
                    value={uploadMeta.accessLevel}
                    onChange={(event) =>
                      setUploadMeta((current) => ({
                        ...current,
                        accessLevel: event.target.value,
                      }))
                    }
                    className="h-11 rounded-lg border border-border bg-card px-3 text-sm text-foreground"
                  >
                    <option value="public">Public</option>
                    <option value="investor">Investor</option>
                  </select>
                  <input
                    type="file"
                    onChange={(event) =>
                      setUploadFile(event.target.files?.[0] || null)
                    }
                    className="block h-11 w-full rounded-lg border border-border bg-card px-3 py-2 text-sm text-foreground file:mr-3 file:border-0 file:bg-transparent"
                  />
                </div>
                <textarea
                  value={uploadMeta.description}
                  onChange={(event) =>
                    setUploadMeta((current) => ({
                      ...current,
                      description: event.target.value,
                    }))
                  }
                  placeholder="Attachment description"
                  className="min-h-20 w-full rounded-lg border border-border bg-card px-3 py-2 text-sm text-foreground"
                />
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => uploadDocumentMutation.mutate()}
                  loading={uploadDocumentMutation.isPending}
                  disabled={!uploadFile}
                >
                  <Upload className="mr-2 h-4 w-4" />
                  Upload Attachment
                </Button>
              </div>
            ) : null}
          </div>
        </div>

        <DialogFooter>
          <Button type="button" variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button
            type="button"
            onClick={() => saveSectionMutation.mutate()}
            loading={saveSectionMutation.isPending}
          >
            {isEditing ? "Save Section" : "Create Section"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
