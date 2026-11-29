export type Theme = 'dark' | 'light'
export type Language = 'pt' | 'en' | 'es'
export type PageFormat = 'balanced' | 'editorial' | 'panoramic'
export type SectionIconPosition = 'before' | 'after'
export type ElementType = 'icon' | 'badge' | 'divider' | 'layout'

export interface Profile {
  name: string
  area: string
  role: string
  level: string
  company: string
  cep: string
  address: string
  location: string
  email: string
  whatsapp: string
  github: string
  linkedin: string
  photoUrl?: string
}

export interface HeroContent {
  title: string
  intro: string
}

export interface AboutContent {
  title: string
  body: string
}

export interface CompetencyItem {
  id: string
  title: string
  description: string
  tags: string[]
}

export interface Project {
  id: string
  name: string
  description: string
  stack: string[]
  href: string
  status: string
  visibility: 'public' | 'private'
  linked: boolean
}

export interface ExperienceItem {
  id: string
  period: string
  company: string
  role: string
  summary: string
  details: string
}

export interface EducationItem {
  id: string
  title: string
  institution: string
  status: string
  period?: string
  description?: string
  href?: string
}

export interface HighlightItem {
  id: string
  title: string
  description: string
  href?: string
  label?: string
}

export interface Appearance {
  theme: Theme
  language: Language
  accent: string
  intensity: number
  spacing: number
  pageFormat: PageFormat
  footerText: string
}

export interface SectionIconConfig {
  icon: string
  size: number
  position: SectionIconPosition
  system: boolean
  color: string
}

export interface TextStyle {
  fontFamily?: string
  fontSize?: number
  fontWeight?: number
  color?: string
  textAlign?: 'left' | 'center' | 'right'
  width?: string
  paddingInline?: string
}

export interface FreeElement {
  id: string
  section: string
  type: ElementType
  icon?: string
  text?: string
  x?: number
  y?: number
  size?: number
  color?: string
  useSystemColor?: boolean
  layout?: string
}

export interface AssistantPosition {
  x: number
  y: number
}

export interface AssistantLayout {
  robot: AssistantPosition
  cta: AssistantPosition
}

export interface EditorState {
  sectionLayouts: Record<string, string>
  sectionIcons: Record<string, SectionIconConfig>
  textStyles: Record<string, TextStyle>
  freeElements: FreeElement[]
  assistantLayout: AssistantLayout
}

export interface AssistantContext {
  id: string
  title: string
  category: string
  keywords: string[]
  content: string
  enabled: boolean
  questions?: string[]
  variations?: string[]
  synonyms?: string[]
  references?: string[]
}

export type AssistantTone = 'profissional' | 'acolhedor' | 'direto' | 'informal'
export type AssistantBlockType = 'pergunta' | 'resposta' | 'condicao' | 'ligacao'
export type AssistantConnectionCondition = 'proximo' | 'sim' | 'nao'

export interface AssistantIdentity {
  name: string
  avatarUrl: string
  welcomeMessage: string
  tone: AssistantTone
  suggestions: string[]
  unknownMessage: string
  visible: boolean
}

export interface AssistantFlowBlock {
  id: string
  type: AssistantBlockType
  title: string
  content: string
  x: number
  y: number
  questions: string[]
  minMatch: number
  targetFlowId?: string
}

export interface AssistantFlowConnection {
  id: string
  from: string
  to: string
  condition?: AssistantConnectionCondition
}

export interface AssistantFlow {
  id: string
  name: string
  enabled: boolean
  blocks: AssistantFlowBlock[]
  connections: AssistantFlowConnection[]
}

export interface AssistantTestCase {
  id: string
  question: string
  expectedContains: string
}

export interface PublishedAssistantConfig {
  identity: AssistantIdentity
  contexts: AssistantContext[]
  flows: AssistantFlow[]
  enabled: boolean
  usePortfolioKnowledge: boolean
  publishedAt: string
}

export interface AssistantConfig {
  greeting: string
  suggestions: string[]
  contexts: AssistantContext[]
  identity?: AssistantIdentity
  flows?: AssistantFlow[]
  testCases?: AssistantTestCase[]
  enabled?: boolean
  usePortfolioKnowledge?: boolean
  published?: PublishedAssistantConfig
}

export interface PortfolioDocument {
  profile: Profile
  hero: HeroContent
  about: AboutContent
  competencies: CompetencyItem[]
  projects: Project[]
  experience: ExperienceItem[]
  education: EducationItem[]
  highlights: HighlightItem[]
  contentBlocks: Record<string, string>
  appearance: Appearance
  assistant: AssistantConfig
  editor: EditorState
  prototypeState?: Record<string, string>
}

export interface PortfolioSnapshot {
  revision: number
  updatedAt: string
  data: PortfolioDocument
}

export interface SavePortfolioRequest {
  expectedRevision: number
  data: PortfolioDocument
}

export interface RevisionWrite<T> {
  expectedRevision: number
  data: T
}

export interface AssistantMessageRequest {
  message: string
  recentContextId?: string
  recentBlockId?: string
  flowId?: string
}

export interface AssistantMessageResponse {
  reply: string
  source: 'portfolio'
  intent?: string
  contextId?: string
  path?: string[]
  fallbackReason?: string
  flowId?: string
  blockId?: string
  matchScore?: number
}
