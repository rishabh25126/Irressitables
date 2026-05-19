export type BusinessSectionVisibility = "public" | "investor" | "owner-admin"

export type BusinessSectionType =
  | "rich_text"
  | "metrics_grid"
  | "financial_table"
  | "shareholding"
  | "risk_factors"
  | "corporate_actions"
  | "ipo_status"
  | "link_list"
  | "document_list"

export interface BusinessDocument {
  _id: string
  id: string
  businessId: string
  name: string
  category: string
  fileSize: number
  mimeType: string
  accessLevel: "public" | "investor"
  description: string
  sectionId: string | null
  displayOrder: number
  createdAt?: string
  updatedAt?: string
}

export interface BusinessSection {
  _id: string
  id: string
  businessId: string
  type: BusinessSectionType
  title: string
  description: string
  visibility: BusinessSectionVisibility
  sortOrder: number
  isEnabled: boolean
  content: Record<string, any>
  attachments: BusinessDocument[]
  hasDraft?: boolean
  publishedAt?: string | null
}

export const SECTION_TYPE_LABELS: Record<BusinessSectionType, string> = {
  rich_text: "Rich Text",
  metrics_grid: "Metrics Grid",
  financial_table: "Financial Table",
  shareholding: "Shareholding",
  risk_factors: "Risk Factors",
  corporate_actions: "Corporate Actions",
  ipo_status: "IPO Status",
  link_list: "Link List",
  document_list: "Document List",
}

export const SECTION_VISIBILITY_LABELS: Record<BusinessSectionVisibility, string> =
  {
    public: "Public",
    investor: "Investor",
    "owner-admin": "Owner/Admin",
  }

export function formatFileSize(bytes?: number) {
  if (!bytes) return "0 B"
  if (bytes >= 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
  if (bytes >= 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${bytes} B`
}

export function normalizeBusinessSections(input: any[] | undefined) {
  return Array.isArray(input) ? (input as BusinessSection[]) : []
}

export function normalizeBusinessDocuments(input: any[] | undefined) {
  return Array.isArray(input) ? (input as BusinessDocument[]) : []
}
