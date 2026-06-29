export type LawfulBasis =
  | '(1) Consent (ความยินยอม)'
  | '(2) Vital Interest (ระงับอันตรายต่อชีวิต/ร่างกาย/สุขภาพ)'
  | '(3) Contract (สัญญา)'
  | '(4) Legal Obligation (หน้าที่ตามกฎหมาย)'
  | '(5) Legitimate Interest (ประโยชน์โดยชอบด้วยกฎหมาย)'
  | '(6) Legal Obligation (ปฏิบัติตามกฎหมาย)'

export type DataSubjectType =
  | 'พนักงาน'
  | 'ลูกค้า'
  | 'คู่ค้า'
  | 'กรรมการบริษัท'
  | 'ผู้ถือหุ้น'
  | 'ผู้สมัครงาน'
  | 'แรงงานต่างด้าว'
  | 'บุคคลภายนอก'

export type RopaStatus = 'draft' | 'review' | 'approved' | 'archived'

export interface RopaActivity {
  id: string
  dept: string
  func: string
  doc_ref: string
  purpose: string
  joint_controller: string | null
  data_subjects: DataSubjectType[]
  data_types: string[]
  accessor: string
  recipients: string[]
  contract: string | null
  cross_border: string | null
  cross_border_safeguard: string | null
  retention_period: string
  security_measures: string
  lawful_basis: LawfulBasis
  law_reference: string
  is_sensitive: boolean
  legitimate_interest: string | null
  data_subject_rights: string[]
  data_source: string
  storage_location: string
  status: RopaStatus
  dpo_approved_at: string | null
  created_at: string
  updated_at: string
}

export type ConsentStatus = 'given' | 'withdrawn' | 'expired' | 'pending'

export interface ConsentRecord {
  id: string
  data_subject_id: string
  activity_id: string
  purpose: string
  status: ConsentStatus
  given_at: string | null
  withdrawn_at: string | null
  expires_at: string | null
  evidence_url: string | null
  created_at: string
}

export type BreachSeverity = 'low' | 'medium' | 'high' | 'critical'
export type BreachStatus = 'detected' | 'investigating' | 'notified_pdpc' | 'notified_subjects' | 'resolved'

export interface DataBreach {
  id: string
  detected_at: string
  description: string
  affected_dept: string[]
  affected_data_types: string[]
  estimated_subjects: number
  severity: BreachSeverity
  status: BreachStatus
  pdpc_notified_at: string | null
  subjects_notified_at: string | null
  resolution_notes: string | null
  dpo_id: string
  created_at: string
}

export interface RightsRequest {
  id: string
  requester_name: string
  requester_email: string
  request_type: 'access' | 'rectification' | 'erasure' | 'portability' | 'objection' | 'restriction'
  description: string
  status: 'pending' | 'in_progress' | 'completed' | 'rejected'
  received_at: string
  due_at: string
  completed_at: string | null
  response_notes: string | null
}
