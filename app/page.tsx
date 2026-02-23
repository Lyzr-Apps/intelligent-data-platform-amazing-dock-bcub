'use client'

import React, { useState, useEffect, useRef, useCallback } from 'react'
import { callAIAgent, type AIAgentResponse } from '@/lib/aiAgent'
import {
  uploadAndTrainDocument,
  getDocuments,
  deleteDocuments,
  type RAGDocument,
} from '@/lib/ragKnowledgeBase'
import { Card, CardHeader, CardTitle, CardDescription, CardContent, CardFooter } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { Badge } from '@/components/ui/badge'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Separator } from '@/components/ui/separator'
import { Progress } from '@/components/ui/progress'
import { Label } from '@/components/ui/label'
import { Switch } from '@/components/ui/switch'
import { Collapsible, CollapsibleTrigger, CollapsibleContent } from '@/components/ui/collapsible'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import {
  FiFileText,
  FiSearch,
  FiTrendingUp,
  FiClock,
  FiUpload,
  FiDownload,
  FiSend,
  FiChevronLeft,
  FiChevronRight,
  FiGrid,
  FiList,
  FiTrash2,
  FiPlus,
  FiX,
  FiMessageSquare,
  FiBarChart2,
  FiTarget,
  FiBookmark,
} from 'react-icons/fi'
import {
  Loader2,
  ChevronDown,
  ChevronUp,
  Home,
  MessageCircle,
  BarChart3,
  FolderOpen,
  Rocket,
  User,
  Menu,
  ExternalLink,
  AlertCircle,
  CheckCircle2,
  Info,
} from 'lucide-react'

// ─── Constants ───
const DOC_INTELLIGENCE_AGENT_ID = '699b73990263953e570d7a69'
const GTM_STRATEGY_AGENT_ID = '699b739a270e64e9ee18204d'
const ANALYTICS_QUERY_AGENT_ID = '699b739aca193ecd3fccb7a0'
const RAG_ID = '699b736b3dc9e9e528285e3f'

type Screen = 'dashboard' | 'insights' | 'gtm' | 'analytics' | 'documents'

// ─── Interfaces ───
interface Citation {
  document_name: string
  section: string
  relevance: string
}

interface DocInsightResponse {
  answer: string
  citations: Citation[]
  confidence: string
  follow_up_suggestions: string[]
}

interface GTMResponse {
  executive_summary: string
  market_context: string
  methodology: string
  sample_sizes: string
  channel_strategy: string
  timeline: string
  budget_allocation: string
  risk_assessment: string
  citations: Citation[]
}

interface AnalyticsDataPoint {
  metric: string
  value: string
  source: string
  date: string
}

interface AnalyticsSource {
  title: string
  url: string
  snippet: string
}

interface AnalyticsResponse {
  analysis: string
  data_points: AnalyticsDataPoint[]
  sources: AnalyticsSource[]
  trends: string[]
}

interface ChatMessage {
  id: string
  role: 'user' | 'agent'
  content: string
  timestamp: string
  data?: DocInsightResponse | AnalyticsResponse | null
  pdfUrl?: string
}

interface AgentInfo {
  id: string
  name: string
  purpose: string
}

const AGENTS: AgentInfo[] = [
  { id: DOC_INTELLIGENCE_AGENT_ID, name: 'Document Intelligence', purpose: 'Query and analyze uploaded documents' },
  { id: GTM_STRATEGY_AGENT_ID, name: 'GTM Strategy', purpose: 'Generate go-to-market plans' },
  { id: ANALYTICS_QUERY_AGENT_ID, name: 'Analytics Query', purpose: 'Live market analytics and trends' },
]

// ─── Sample Data ───
const SAMPLE_INSIGHTS_MESSAGES: ChatMessage[] = [
  {
    id: 's1',
    role: 'user',
    content: 'What are the key trends in the personal care segment for Q4?',
    timestamp: '2:30 PM',
  },
  {
    id: 's2',
    role: 'agent',
    content: '',
    timestamp: '2:31 PM',
    data: {
      answer: '## Key Trends in Personal Care - Q4\n\nThe personal care segment has shown **strong growth** of 12.3% YoY in Q4, driven primarily by:\n\n1. **Natural and organic products** continue to gain market share, now representing 28% of the category\n2. **Premium tier expansion** - consumers are trading up, with premium SKUs growing at 18% versus 7% for mass market\n3. **Regional distribution** has expanded to cover 340+ new tier-2 cities\n\n### Channel Performance\n- Modern trade grew by 15%\n- E-commerce channel surged by 34%\n- General trade remained stable at 4% growth\n\nThe data suggests strong momentum heading into the next fiscal year.',
      citations: [
        { document_name: 'Q4_Market_Report_2024.pdf', section: 'Personal Care Overview', relevance: 'high' },
        { document_name: 'Channel_Distribution_Analysis.pdf', section: 'Growth Metrics', relevance: 'medium' },
        { document_name: 'Consumer_Insights_Survey.docx', section: 'Purchase Behavior', relevance: 'high' },
      ],
      confidence: 'high',
      follow_up_suggestions: [
        'How does this compare to the hair care sub-segment?',
        'What are the top-performing SKUs in natural personal care?',
        'Show me the regional breakdown for tier-2 city expansion',
      ],
    },
  },
]

const SAMPLE_ANALYTICS_MESSAGES: ChatMessage[] = [
  {
    id: 'a1',
    role: 'user',
    content: 'What is the current market share trend for Trivision shampoo brands?',
    timestamp: '3:15 PM',
  },
  {
    id: 'a2',
    role: 'agent',
    content: '',
    timestamp: '3:16 PM',
    data: {
      analysis: '## Trivision Shampoo Market Share Analysis\n\nTrivision\'s shampoo portfolio holds a **combined market share of 8.7%** in the Indian FMCG shampoo category.\n\n### Brand-wise Breakdown\n- **Chik Shampoo**: 5.2% market share (sachet segment leader in South India)\n- **Nyle Naturals**: 2.1% market share (growing at 14% QoQ)\n- **Meera Strong & Healthy**: 1.4% market share\n\nThe overall category is valued at **INR 12,400 Cr** with a CAGR of 9.2%. Trivision\'s growth rate of **11.8%** outpaces the category average, primarily driven by Nyle\'s premiumization strategy and Chik\'s rural penetration.',
      data_points: [
        { metric: 'Total Market Share', value: '8.7%', source: 'Nielsen Retail Audit', date: '2024-Q4' },
        { metric: 'Category Value', value: 'INR 12,400 Cr', source: 'Industry Report', date: '2024' },
        { metric: 'Growth Rate', value: '11.8% YoY', source: 'Internal Analytics', date: '2024-Q4' },
        { metric: 'Sachet Segment Share', value: '22.3%', source: 'Nielsen', date: '2024-Q3' },
      ],
      sources: [
        { title: 'Nielsen India FMCG Report Q4 2024', url: 'https://nielsen.com/report/fmcg-india', snippet: 'Shampoo category analysis covering urban and rural markets...' },
        { title: 'IBEF Personal Care Sector', url: 'https://ibef.org/personal-care', snippet: 'India personal care market projected to reach USD 28B by 2025...' },
      ],
      trends: [
        'Sachet-to-bottle migration in urban areas',
        'Natural ingredients premium growing 18% YoY',
        'D2C channel emerging as third largest after GT and MT',
        'Rural penetration accelerating in East India',
      ],
    },
  },
]

const SAMPLE_RECENT_QUERIES = [
  { query: 'Q4 personal care trends', time: '2 hours ago', snippet: 'Strong 12.3% YoY growth in personal care...' },
  { query: 'Shampoo market share analysis', time: '4 hours ago', snippet: 'Trivision holds 8.7% combined share...' },
  { query: 'Channel distribution performance', time: '1 day ago', snippet: 'E-commerce surged 34% while modern trade...' },
  { query: 'Budget allocation for new launch', time: '2 days ago', snippet: 'Recommended 40% ATL, 30% BTL, 30% digital...' },
]

const SAMPLE_DOCS: RAGDocument[] = [
  { fileName: 'Q4_Market_Report_2024.pdf', fileType: 'pdf', status: 'active', uploadedAt: '2024-12-15' },
  { fileName: 'Channel_Distribution_Analysis.pdf', fileType: 'pdf', status: 'active', uploadedAt: '2024-12-10' },
  { fileName: 'Consumer_Insights_Survey.docx', fileType: 'docx', status: 'active', uploadedAt: '2024-12-08' },
  { fileName: 'Brand_Strategy_2025.pdf', fileType: 'pdf', status: 'processing', uploadedAt: '2024-12-20' },
  { fileName: 'Supply_Chain_Report.txt', fileType: 'txt', status: 'active', uploadedAt: '2024-11-30' },
]

// ─── Markdown Renderer ───
function formatInline(text: string) {
  const parts = text.split(/\*\*(.*?)\*\*/g)
  if (parts.length === 1) return text
  return parts.map((part, i) =>
    i % 2 === 1 ? (
      <strong key={i} className="font-semibold">
        {part}
      </strong>
    ) : (
      <span key={i}>{part}</span>
    )
  )
}

function renderMarkdown(text: string) {
  if (!text) return null
  return (
    <div className="space-y-2">
      {text.split('\n').map((line, i) => {
        if (line.startsWith('### '))
          return (
            <h4 key={i} className="font-semibold text-sm mt-3 mb-1 font-serif">
              {line.slice(4)}
            </h4>
          )
        if (line.startsWith('## '))
          return (
            <h3 key={i} className="font-semibold text-base mt-3 mb-1 font-serif">
              {line.slice(3)}
            </h3>
          )
        if (line.startsWith('# '))
          return (
            <h2 key={i} className="font-bold text-lg mt-4 mb-2 font-serif">
              {line.slice(2)}
            </h2>
          )
        if (line.startsWith('- ') || line.startsWith('* '))
          return (
            <li key={i} className="ml-4 list-disc text-sm">
              {formatInline(line.slice(2))}
            </li>
          )
        if (/^\d+\.\s/.test(line))
          return (
            <li key={i} className="ml-4 list-decimal text-sm">
              {formatInline(line.replace(/^\d+\.\s/, ''))}
            </li>
          )
        if (!line.trim()) return <div key={i} className="h-1" />
        return (
          <p key={i} className="text-sm leading-relaxed">
            {formatInline(line)}
          </p>
        )
      })}
    </div>
  )
}

// ─── Generate ID ───
function generateId() {
  return Math.random().toString(36).substring(2, 12)
}

// ─── ErrorBoundary ───
class PageErrorBoundary extends React.Component<
  { children: React.ReactNode },
  { hasError: boolean; error: string }
> {
  constructor(props: { children: React.ReactNode }) {
    super(props)
    this.state = { hasError: false, error: '' }
  }
  static getDerivedStateFromError(error: Error) {
    return { hasError: true, error: error.message }
  }
  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center bg-background text-foreground">
          <div className="text-center p-8 max-w-md">
            <h2 className="text-xl font-semibold mb-2 font-serif">Something went wrong</h2>
            <p className="text-muted-foreground mb-4 text-sm">{this.state.error}</p>
            <button
              onClick={() => this.setState({ hasError: false, error: '' })}
              className="px-4 py-2 bg-primary text-primary-foreground rounded-lg text-sm"
            >
              Try again
            </button>
          </div>
        </div>
      )
    }
    return this.props.children
  }
}

// ─── Typing Indicator ───
function TypingIndicator() {
  return (
    <div className="flex items-center gap-1 px-4 py-3">
      <div className="w-2 h-2 rounded-full bg-primary/60 animate-bounce" style={{ animationDelay: '0ms' }} />
      <div className="w-2 h-2 rounded-full bg-primary/60 animate-bounce" style={{ animationDelay: '150ms' }} />
      <div className="w-2 h-2 rounded-full bg-primary/60 animate-bounce" style={{ animationDelay: '300ms' }} />
    </div>
  )
}

// ─── Stat Card ───
function StatCard({ icon, value, label, trend }: { icon: React.ReactNode; value: string; label: string; trend: string }) {
  return (
    <Card className="hover:shadow-md transition-shadow duration-200">
      <CardContent className="p-5">
        <div className="flex items-start justify-between">
          <div className="p-2.5 rounded-lg bg-primary/10 text-primary">{icon}</div>
          <span className="text-xs text-muted-foreground font-sans">{trend}</span>
        </div>
        <div className="mt-3">
          <p className="text-2xl font-bold font-serif">{value}</p>
          <p className="text-sm text-muted-foreground font-sans mt-0.5">{label}</p>
        </div>
      </CardContent>
    </Card>
  )
}

// ─── Citation Badge ───
function CitationBadge({ citation }: { citation: Citation }) {
  const colorMap: Record<string, string> = {
    high: 'bg-green-100 text-green-800 border-green-200',
    medium: 'bg-amber-100 text-amber-800 border-amber-200',
    low: 'bg-gray-100 text-gray-700 border-gray-200',
  }
  const classes = colorMap[citation?.relevance ?? ''] ?? colorMap.low
  return (
    <span className={`inline-flex items-center gap-1 px-2.5 py-1 text-xs rounded-full border font-sans ${classes}`}>
      <FiFileText className="w-3 h-3" />
      {citation?.document_name ?? 'Unknown'}
    </span>
  )
}

// ─── Confidence Badge ───
function ConfidenceBadge({ level }: { level: string }) {
  const config: Record<string, { bg: string; text: string; label: string }> = {
    high: { bg: 'bg-green-100', text: 'text-green-800', label: 'High Confidence' },
    medium: { bg: 'bg-amber-100', text: 'text-amber-800', label: 'Medium Confidence' },
    low: { bg: 'bg-red-100', text: 'text-red-800', label: 'Low Confidence' },
  }
  const c = config[level ?? ''] ?? config.medium
  return (
    <span className={`inline-flex items-center gap-1 px-2 py-0.5 text-xs rounded-full font-sans ${c.bg} ${c.text}`}>
      <CheckCircle2 className="w-3 h-3" />
      {c.label}
    </span>
  )
}

// ─── Status Inline Message ───
function StatusMessage({ type, message }: { type: 'success' | 'error' | 'info' | 'processing'; message: string }) {
  const config = {
    success: { bg: 'bg-green-50 border-green-200', text: 'text-green-800', Icon: CheckCircle2 },
    error: { bg: 'bg-red-50 border-red-200', text: 'text-red-800', Icon: AlertCircle },
    info: { bg: 'bg-blue-50 border-blue-200', text: 'text-blue-800', Icon: Info },
    processing: { bg: 'bg-amber-50 border-amber-200', text: 'text-amber-800', Icon: Loader2 },
  }
  const c = config[type]
  return (
    <div className={`flex items-center gap-2 px-3 py-2 rounded-lg border text-sm font-sans ${c.bg} ${c.text}`}>
      <c.Icon className={`w-4 h-4 flex-shrink-0 ${type === 'processing' ? 'animate-spin' : ''}`} />
      <span>{message}</span>
    </div>
  )
}

// ─── Sidebar Navigation ───
function SidebarNav({
  active,
  onNavigate,
  collapsed,
  onToggle,
}: {
  active: Screen
  onNavigate: (s: Screen) => void
  collapsed: boolean
  onToggle: () => void
}) {
  const items: { key: Screen; label: string; icon: React.ReactNode }[] = [
    { key: 'dashboard', label: 'Dashboard', icon: <Home className="w-5 h-5" /> },
    { key: 'insights', label: 'Ask Insights', icon: <MessageCircle className="w-5 h-5" /> },
    { key: 'gtm', label: 'GTM Planner', icon: <Rocket className="w-5 h-5" /> },
    { key: 'analytics', label: 'Live Analytics', icon: <BarChart3 className="w-5 h-5" /> },
    { key: 'documents', label: 'Document Library', icon: <FolderOpen className="w-5 h-5" /> },
  ]

  return (
    <div className={`flex flex-col border-r border-border bg-card h-screen transition-all duration-300 ${collapsed ? 'w-16' : 'w-60'}`}>
      <div className="p-4 flex items-center gap-3 border-b border-border/50">
        <div className="w-8 h-8 rounded-lg bg-primary flex items-center justify-center flex-shrink-0">
          <span className="text-primary-foreground font-bold text-sm font-serif">CK</span>
        </div>
        {!collapsed && (
          <span className="font-bold text-base font-serif tracking-wide truncate">Trivision AI</span>
        )}
      </div>

      <nav className="flex-1 py-4 space-y-1 px-2">
        {items.map((item) => (
          <button
            key={item.key}
            onClick={() => onNavigate(item.key)}
            className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-sans transition-colors duration-150 ${active === item.key ? 'bg-primary text-primary-foreground shadow-sm' : 'text-foreground hover:bg-secondary'}`}
          >
            {item.icon}
            {!collapsed && <span className="truncate">{item.label}</span>}
          </button>
        ))}
      </nav>

      <div className="p-3 border-t border-border/50">
        <button
          onClick={onToggle}
          className="w-full flex items-center justify-center p-2 rounded-lg hover:bg-secondary text-muted-foreground transition-colors"
        >
          {collapsed ? <FiChevronRight className="w-4 h-4" /> : <FiChevronLeft className="w-4 h-4" />}
        </button>
      </div>
    </div>
  )
}

// ─── Header ───
function HeaderBar({
  title,
  onMenuToggle,
  sampleData,
  onSampleToggle,
}: {
  title: string
  onMenuToggle: () => void
  sampleData: boolean
  onSampleToggle: (v: boolean) => void
}) {
  return (
    <header className="h-14 border-b border-border/50 bg-card flex items-center justify-between px-5 flex-shrink-0">
      <div className="flex items-center gap-3">
        <button onClick={onMenuToggle} className="lg:hidden p-1.5 rounded-lg hover:bg-secondary">
          <Menu className="w-5 h-5" />
        </button>
        <h1 className="text-lg font-bold font-serif tracking-wide">{title}</h1>
      </div>
      <div className="flex items-center gap-4">
        <div className="flex items-center gap-2">
          <Label htmlFor="sample-toggle" className="text-xs text-muted-foreground font-sans cursor-pointer">
            Sample Data
          </Label>
          <Switch id="sample-toggle" checked={sampleData} onCheckedChange={onSampleToggle} />
        </div>
        <div className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center">
          <User className="w-4 h-4 text-primary" />
        </div>
      </div>
    </header>
  )
}

// ─── Dashboard Screen ───
function DashboardScreen({
  sampleData,
  onNavigate,
}: {
  sampleData: boolean
  onNavigate: (s: Screen) => void
}) {
  return (
    <div className="p-6 space-y-6 overflow-y-auto h-full">
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          icon={<FiFileText className="w-5 h-5" />}
          value={sampleData ? '47' : '0'}
          label="Total Documents"
          trend={sampleData ? '+5 this week' : '--'}
        />
        <StatCard
          icon={<FiSearch className="w-5 h-5" />}
          value={sampleData ? '128' : '0'}
          label="Queries This Week"
          trend={sampleData ? '+23% vs last' : '--'}
        />
        <StatCard
          icon={<FiTarget className="w-5 h-5" />}
          value={sampleData ? '12' : '0'}
          label="GTM Plans Generated"
          trend={sampleData ? '3 active' : '--'}
        />
        <StatCard
          icon={<FiClock className="w-5 h-5" />}
          value={sampleData ? '2.4s' : '--'}
          label="Avg Response Time"
          trend={sampleData ? '-12% faster' : '--'}
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <Card className="lg:col-span-2">
          <CardHeader className="pb-3">
            <CardTitle className="text-base font-serif">Recent Queries</CardTitle>
            <CardDescription className="font-sans text-xs">Your latest document intelligence queries</CardDescription>
          </CardHeader>
          <CardContent>
            {sampleData ? (
              <div className="space-y-3">
                {SAMPLE_RECENT_QUERIES.map((q, i) => (
                  <button
                    key={i}
                    onClick={() => onNavigate('insights')}
                    className="w-full text-left p-3 rounded-lg hover:bg-secondary/60 transition-colors border border-transparent hover:border-border/50"
                  >
                    <div className="flex items-start justify-between">
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium font-sans truncate">{q.query}</p>
                        <p className="text-xs text-muted-foreground mt-1 line-clamp-1">{q.snippet}</p>
                      </div>
                      <span className="text-xs text-muted-foreground font-sans ml-3 flex-shrink-0">{q.time}</span>
                    </div>
                  </button>
                ))}
              </div>
            ) : (
              <div className="text-center py-8">
                <FiSearch className="w-8 h-8 mx-auto text-muted-foreground/40 mb-3" />
                <p className="text-sm text-muted-foreground font-sans">No recent queries yet</p>
                <Button
                  variant="outline"
                  size="sm"
                  className="mt-3 font-sans"
                  onClick={() => onNavigate('insights')}
                >
                  Ask your first question
                </Button>
              </div>
            )}
          </CardContent>
        </Card>

        <div className="space-y-4">
          <h3 className="text-sm font-semibold font-serif text-muted-foreground px-1">Quick Actions</h3>
          <button onClick={() => onNavigate('insights')} className="w-full">
            <Card className="hover:shadow-md transition-all duration-200 hover:border-primary/30 cursor-pointer">
              <CardContent className="p-4 flex items-center gap-3">
                <div className="p-2 rounded-lg bg-primary/10">
                  <MessageCircle className="w-5 h-5 text-primary" />
                </div>
                <div className="text-left">
                  <p className="text-sm font-semibold font-sans">Ask Insights</p>
                  <p className="text-xs text-muted-foreground">Query your documents</p>
                </div>
              </CardContent>
            </Card>
          </button>
          <button onClick={() => onNavigate('gtm')} className="w-full">
            <Card className="hover:shadow-md transition-all duration-200 hover:border-primary/30 cursor-pointer">
              <CardContent className="p-4 flex items-center gap-3">
                <div className="p-2 rounded-lg bg-primary/10">
                  <Rocket className="w-5 h-5 text-primary" />
                </div>
                <div className="text-left">
                  <p className="text-sm font-semibold font-sans">GTM Planner</p>
                  <p className="text-xs text-muted-foreground">Build launch strategies</p>
                </div>
              </CardContent>
            </Card>
          </button>
          <button onClick={() => onNavigate('analytics')} className="w-full">
            <Card className="hover:shadow-md transition-all duration-200 hover:border-primary/30 cursor-pointer">
              <CardContent className="p-4 flex items-center gap-3">
                <div className="p-2 rounded-lg bg-primary/10">
                  <BarChart3 className="w-5 h-5 text-primary" />
                </div>
                <div className="text-left">
                  <p className="text-sm font-semibold font-sans">Live Analytics</p>
                  <p className="text-xs text-muted-foreground">Market data queries</p>
                </div>
              </CardContent>
            </Card>
          </button>
        </div>
      </div>

      <Card>
        <CardHeader className="pb-3">
          <div className="flex items-center justify-between">
            <div>
              <CardTitle className="text-base font-serif">Recent Uploads</CardTitle>
              <CardDescription className="font-sans text-xs">Documents added to your knowledge base</CardDescription>
            </div>
            <Button variant="outline" size="sm" className="font-sans" onClick={() => onNavigate('documents')}>
              <FiPlus className="w-3.5 h-3.5 mr-1.5" /> Upload
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          {sampleData ? (
            <div className="space-y-2">
              {SAMPLE_DOCS.slice(0, 3).map((doc, i) => (
                <div key={i} className="flex items-center justify-between p-2.5 rounded-lg hover:bg-secondary/40">
                  <div className="flex items-center gap-3">
                    <FiFileText className="w-4 h-4 text-primary flex-shrink-0" />
                    <div>
                      <p className="text-sm font-sans">{doc.fileName}</p>
                      <p className="text-xs text-muted-foreground">{doc.uploadedAt}</p>
                    </div>
                  </div>
                  <Badge variant={doc.status === 'active' ? 'secondary' : 'outline'} className="text-xs font-sans">
                    {doc.status === 'active' ? 'Indexed' : 'Processing'}
                  </Badge>
                </div>
              ))}
            </div>
          ) : (
            <div className="text-center py-6">
              <FiUpload className="w-6 h-6 mx-auto text-muted-foreground/40 mb-2" />
              <p className="text-sm text-muted-foreground font-sans">No documents uploaded yet</p>
            </div>
          )}
        </CardContent>
      </Card>

      <AgentStatusPanel activeAgentId={null} />
    </div>
  )
}

// ─── Insights Chat Screen ───
function InsightsChatScreen({ sampleData }: { sampleData: boolean }) {
  const [messages, setMessages] = useState<ChatMessage[]>([])
  const [input, setInput] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [showSources, setShowSources] = useState(true)
  const [sessionId] = useState(() => generateId())
  const scrollRef = useRef<HTMLDivElement>(null)

  const displayMessages = sampleData && messages.length === 0 ? SAMPLE_INSIGHTS_MESSAGES : messages

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight
    }
  }, [displayMessages, loading])

  const handleSend = useCallback(async () => {
    const trimmed = input.trim()
    if (!trimmed || loading) return

    setError(null)
    const userMsg: ChatMessage = {
      id: generateId(),
      role: 'user',
      content: trimmed,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    }
    setMessages((prev) => [...prev, userMsg])
    setInput('')
    setLoading(true)

    try {
      const result = await callAIAgent(trimmed, DOC_INTELLIGENCE_AGENT_ID, { session_id: sessionId })
      if (result.success) {
        const data = result?.response?.result ?? {}
        const answer = typeof data?.answer === 'string' ? data.answer : ''
        const citations = Array.isArray(data?.citations) ? data.citations : []
        const confidence = typeof data?.confidence === 'string' ? data.confidence : 'medium'
        const followUp = Array.isArray(data?.follow_up_suggestions) ? data.follow_up_suggestions : []
        const agentMsg: ChatMessage = {
          id: generateId(),
          role: 'agent',
          content: answer,
          timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
          data: { answer, citations, confidence, follow_up_suggestions: followUp },
        }
        setMessages((prev) => [...prev, agentMsg])
      } else {
        setError(result?.error ?? 'Failed to get a response. Please try again.')
      }
    } catch (err) {
      setError('Network error. Please check your connection.')
    } finally {
      setLoading(false)
    }
  }, [input, loading, sessionId])

  const handleFollowUp = (suggestion: string) => {
    setInput(suggestion)
  }

  const allCitations: Citation[] = []
  displayMessages.forEach((m) => {
    if (m.data && 'citations' in m.data) {
      const cits = Array.isArray((m.data as DocInsightResponse)?.citations) ? (m.data as DocInsightResponse).citations : []
      cits.forEach((c) => {
        if (!allCitations.find((ac) => ac.document_name === c.document_name)) {
          allCitations.push(c)
        }
      })
    }
  })

  return (
    <div className="flex h-full overflow-hidden">
      <div className="flex-1 flex flex-col">
        <div ref={scrollRef} className="flex-1 overflow-y-auto p-5 space-y-4">
          {displayMessages.length === 0 && !loading && (
            <div className="flex flex-col items-center justify-center h-full text-center">
              <MessageCircle className="w-12 h-12 text-muted-foreground/30 mb-4" />
              <h3 className="text-lg font-serif font-semibold mb-1">Ask Document Insights</h3>
              <p className="text-sm text-muted-foreground font-sans max-w-sm">
                Query your uploaded documents using natural language. Get answers with citations and confidence scores.
              </p>
            </div>
          )}

          {displayMessages.map((msg) => (
            <div key={msg.id} className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}>
              <div className="max-w-[80%]">
                <div className={`rounded-xl px-4 py-3 ${msg.role === 'user' ? 'bg-primary text-primary-foreground' : 'bg-card border border-border/50 shadow-sm'}`}>
                  {msg.role === 'user' ? (
                    <p className="text-sm font-sans">{msg.content}</p>
                  ) : (
                    <div className="space-y-3">
                      {msg.data && 'answer' in msg.data && (
                        <>
                          {renderMarkdown((msg.data as DocInsightResponse)?.answer ?? '')}
                          {(msg.data as DocInsightResponse)?.confidence && (
                            <div className="pt-2">
                              <ConfidenceBadge level={(msg.data as DocInsightResponse).confidence} />
                            </div>
                          )}
                          {Array.isArray((msg.data as DocInsightResponse)?.citations) &&
                            (msg.data as DocInsightResponse).citations.length > 0 && (
                              <div className="pt-2 flex flex-wrap gap-1.5">
                                {(msg.data as DocInsightResponse).citations.map((cit, ci) => (
                                  <CitationBadge key={ci} citation={cit} />
                                ))}
                              </div>
                            )}
                          {Array.isArray((msg.data as DocInsightResponse)?.follow_up_suggestions) &&
                            (msg.data as DocInsightResponse).follow_up_suggestions.length > 0 && (
                              <div className="pt-3 border-t border-border/30 mt-3">
                                <p className="text-xs text-muted-foreground mb-2 font-sans">Suggested follow-ups:</p>
                                <div className="flex flex-wrap gap-1.5">
                                  {(msg.data as DocInsightResponse).follow_up_suggestions.map((s, si) => (
                                    <button
                                      key={si}
                                      onClick={() => handleFollowUp(s)}
                                      className="text-xs px-2.5 py-1 rounded-full border border-primary/30 text-primary hover:bg-primary/10 transition-colors font-sans"
                                    >
                                      {s}
                                    </button>
                                  ))}
                                </div>
                              </div>
                            )}
                        </>
                      )}
                      {msg.content && !msg.data && renderMarkdown(msg.content)}
                    </div>
                  )}
                </div>
                <p className="text-xs text-muted-foreground mt-1 px-1 font-sans">{msg.timestamp}</p>
              </div>
            </div>
          ))}

          {loading && (
            <div className="flex justify-start">
              <div className="bg-card border border-border/50 rounded-xl shadow-sm">
                <TypingIndicator />
              </div>
            </div>
          )}
        </div>

        {error && (
          <div className="px-5 pb-2">
            <StatusMessage type="error" message={error} />
          </div>
        )}

        <div className="p-4 border-t border-border/50 bg-card">
          <div className="flex gap-2">
            <Input
              placeholder="Ask a question about your documents..."
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault()
                  handleSend()
                }
              }}
              disabled={loading}
              className="flex-1 font-sans"
            />
            <Button onClick={handleSend} disabled={loading || !input.trim()} className="font-sans">
              {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <FiSend className="w-4 h-4" />}
              <span className="ml-2 hidden sm:inline">Ask</span>
            </Button>
          </div>
        </div>
      </div>

      <div className={`border-l border-border/50 bg-card transition-all duration-300 ${showSources ? 'w-72' : 'w-0'} hidden lg:block overflow-hidden`}>
        <div className="p-4 border-b border-border/50 flex items-center justify-between">
          <h3 className="text-sm font-semibold font-serif">Sources Referenced</h3>
          <button
            onClick={() => setShowSources(!showSources)}
            className="p-1 rounded hover:bg-secondary text-muted-foreground"
          >
            <FiX className="w-4 h-4" />
          </button>
        </div>
        <ScrollArea className="h-[calc(100%-3.5rem)]">
          <div className="p-4 space-y-3">
            {allCitations.length > 0 ? (
              allCitations.map((cit, i) => (
                <div key={i} className="p-3 rounded-lg bg-secondary/50 border border-border/30">
                  <div className="flex items-start gap-2">
                    <FiFileText className="w-4 h-4 text-primary mt-0.5 flex-shrink-0" />
                    <div className="min-w-0">
                      <p className="text-xs font-medium font-sans truncate">{cit?.document_name ?? 'Unknown'}</p>
                      <p className="text-xs text-muted-foreground mt-0.5">{cit?.section ?? ''}</p>
                      <Badge variant="outline" className="text-[10px] mt-1.5 font-sans">
                        {cit?.relevance ?? 'unknown'} relevance
                      </Badge>
                    </div>
                  </div>
                </div>
              ))
            ) : (
              <div className="text-center py-8">
                <FiBookmark className="w-6 h-6 mx-auto text-muted-foreground/30 mb-2" />
                <p className="text-xs text-muted-foreground font-sans">Sources will appear here</p>
              </div>
            )}
          </div>
        </ScrollArea>
      </div>
    </div>
  )
}

// ─── GTM Planner Screen ───
function GTMPlannerScreen({ sampleData }: { sampleData: boolean }) {
  const [formData, setFormData] = useState({
    productName: '',
    category: '',
    targetMarket: '',
    launchTimeline: '',
    budgetRange: '',
    objectives: '',
  })
  const [gtmResult, setGtmResult] = useState<GTMResponse | null>(null)
  const [pdfUrl, setPdfUrl] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [refineInput, setRefineInput] = useState('')
  const [sessionId] = useState(() => generateId())
  const [openSections, setOpenSections] = useState<Record<string, boolean>>({
    executive_summary: true,
    market_context: true,
    methodology: false,
    sample_sizes: false,
    channel_strategy: true,
    timeline: true,
    budget_allocation: true,
    risk_assessment: false,
  })

  useEffect(() => {
    if (sampleData) {
      setFormData({
        productName: 'Nyle Naturals Anti-Dandruff Shampoo',
        category: 'Personal Care',
        targetMarket: 'Tier-1 and Tier-2 cities, South India focus',
        launchTimeline: '2025-06-01',
        budgetRange: 'INR 15-20 Crore',
        objectives: 'Achieve 3% market share in anti-dandruff segment within 12 months. Position as natural alternative to Head & Shoulders. Leverage Trivision distribution network for quick penetration.',
      })
    } else {
      setFormData({
        productName: '',
        category: '',
        targetMarket: '',
        launchTimeline: '',
        budgetRange: '',
        objectives: '',
      })
    }
  }, [sampleData])

  const toggleSection = (key: string) => {
    setOpenSections((prev) => ({ ...prev, [key]: !prev[key] }))
  }

  const handleGenerate = async () => {
    if (!formData.productName.trim()) {
      setError('Please enter a product name')
      return
    }
    setError(null)
    setLoading(true)
    setGtmResult(null)
    setPdfUrl(null)

    const message = `Generate a GTM plan for: Product: ${formData.productName}, Category: ${formData.category || 'General'}, Target Market: ${formData.targetMarket || 'Pan India'}, Timeline: ${formData.launchTimeline || 'Q2 2025'}, Budget: ${formData.budgetRange || 'Not specified'}, Objectives: ${formData.objectives || 'Market penetration and brand awareness'}`

    try {
      const result = await callAIAgent(message, GTM_STRATEGY_AGENT_ID, { session_id: sessionId })
      if (result.success) {
        const data = result?.response?.result ?? {}
        const gtm: GTMResponse = {
          executive_summary: typeof data?.executive_summary === 'string' ? data.executive_summary : '',
          market_context: typeof data?.market_context === 'string' ? data.market_context : '',
          methodology: typeof data?.methodology === 'string' ? data.methodology : '',
          sample_sizes: typeof data?.sample_sizes === 'string' ? data.sample_sizes : '',
          channel_strategy: typeof data?.channel_strategy === 'string' ? data.channel_strategy : '',
          timeline: typeof data?.timeline === 'string' ? data.timeline : '',
          budget_allocation: typeof data?.budget_allocation === 'string' ? data.budget_allocation : '',
          risk_assessment: typeof data?.risk_assessment === 'string' ? data.risk_assessment : '',
          citations: Array.isArray(data?.citations) ? data.citations : [],
        }
        setGtmResult(gtm)

        const artifactFiles = result?.module_outputs?.artifact_files
        if (Array.isArray(artifactFiles) && artifactFiles.length > 0) {
          const url = artifactFiles[0]?.file_url
          if (typeof url === 'string' && url.length > 0) {
            setPdfUrl(url)
          }
        }
      } else {
        setError(result?.error ?? 'Failed to generate GTM plan.')
      }
    } catch (err) {
      setError('Network error. Please check your connection.')
    } finally {
      setLoading(false)
    }
  }

  const handleRefine = async () => {
    if (!refineInput.trim() || loading) return
    setLoading(true)
    setError(null)
    const message = `Refine the GTM plan with the following feedback: ${refineInput}`
    try {
      const result = await callAIAgent(message, GTM_STRATEGY_AGENT_ID, { session_id: sessionId })
      if (result.success) {
        const data = result?.response?.result ?? {}
        const gtm: GTMResponse = {
          executive_summary: typeof data?.executive_summary === 'string' ? data.executive_summary : gtmResult?.executive_summary ?? '',
          market_context: typeof data?.market_context === 'string' ? data.market_context : gtmResult?.market_context ?? '',
          methodology: typeof data?.methodology === 'string' ? data.methodology : gtmResult?.methodology ?? '',
          sample_sizes: typeof data?.sample_sizes === 'string' ? data.sample_sizes : gtmResult?.sample_sizes ?? '',
          channel_strategy: typeof data?.channel_strategy === 'string' ? data.channel_strategy : gtmResult?.channel_strategy ?? '',
          timeline: typeof data?.timeline === 'string' ? data.timeline : gtmResult?.timeline ?? '',
          budget_allocation: typeof data?.budget_allocation === 'string' ? data.budget_allocation : gtmResult?.budget_allocation ?? '',
          risk_assessment: typeof data?.risk_assessment === 'string' ? data.risk_assessment : gtmResult?.risk_assessment ?? '',
          citations: Array.isArray(data?.citations) ? data.citations : gtmResult?.citations ?? [],
        }
        setGtmResult(gtm)
        setRefineInput('')

        const artifactFiles = result?.module_outputs?.artifact_files
        if (Array.isArray(artifactFiles) && artifactFiles.length > 0) {
          const url = artifactFiles[0]?.file_url
          if (typeof url === 'string' && url.length > 0) {
            setPdfUrl(url)
          }
        }
      } else {
        setError(result?.error ?? 'Failed to refine the plan.')
      }
    } catch (err) {
      setError('Network error.')
    } finally {
      setLoading(false)
    }
  }

  const sectionConfig: { key: keyof Omit<GTMResponse, 'citations'>; label: string; icon: React.ReactNode }[] = [
    { key: 'executive_summary', label: 'Executive Summary', icon: <FiBookmark className="w-4 h-4" /> },
    { key: 'market_context', label: 'Market Context', icon: <FiTrendingUp className="w-4 h-4" /> },
    { key: 'methodology', label: 'Methodology', icon: <FiSearch className="w-4 h-4" /> },
    { key: 'sample_sizes', label: 'Sample Sizes', icon: <FiBarChart2 className="w-4 h-4" /> },
    { key: 'channel_strategy', label: 'Channel Strategy', icon: <FiGrid className="w-4 h-4" /> },
    { key: 'timeline', label: 'Timeline', icon: <FiClock className="w-4 h-4" /> },
    { key: 'budget_allocation', label: 'Budget Allocation', icon: <FiTarget className="w-4 h-4" /> },
    { key: 'risk_assessment', label: 'Risk Assessment', icon: <AlertCircle className="w-4 h-4" /> },
  ]

  return (
    <div className="flex h-full overflow-hidden">
      <div className="w-full lg:w-[380px] border-r border-border/50 flex flex-col bg-card overflow-y-auto flex-shrink-0">
        <div className="p-5 space-y-4">
          <div>
            <h2 className="text-lg font-bold font-serif mb-1">GTM Plan Builder</h2>
            <p className="text-xs text-muted-foreground font-sans">Configure your product launch strategy</p>
          </div>

          <div className="space-y-3.5">
            <div>
              <Label htmlFor="product-name" className="text-xs font-sans font-medium">Product Name *</Label>
              <Input
                id="product-name"
                placeholder="e.g. Nyle Naturals Shampoo"
                value={formData.productName}
                onChange={(e) => setFormData((prev) => ({ ...prev, productName: e.target.value }))}
                className="mt-1 font-sans"
              />
            </div>

            <div>
              <Label htmlFor="category-select" className="text-xs font-sans font-medium">Category</Label>
              <Select
                value={formData.category}
                onValueChange={(v) => setFormData((prev) => ({ ...prev, category: v }))}
              >
                <SelectTrigger className="mt-1 font-sans">
                  <SelectValue placeholder="Select category" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="Personal Care">Personal Care</SelectItem>
                  <SelectItem value="Food Products">Food Products</SelectItem>
                  <SelectItem value="Beverages">Beverages</SelectItem>
                  <SelectItem value="Home Care">Home Care</SelectItem>
                  <SelectItem value="Other">Other</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div>
              <Label htmlFor="target-market" className="text-xs font-sans font-medium">Target Market / City</Label>
              <Input
                id="target-market"
                placeholder="e.g. South India, Tier-2 cities"
                value={formData.targetMarket}
                onChange={(e) => setFormData((prev) => ({ ...prev, targetMarket: e.target.value }))}
                className="mt-1 font-sans"
              />
            </div>

            <div>
              <Label htmlFor="launch-timeline" className="text-xs font-sans font-medium">Launch Timeline</Label>
              <Input
                id="launch-timeline"
                type="date"
                value={formData.launchTimeline}
                onChange={(e) => setFormData((prev) => ({ ...prev, launchTimeline: e.target.value }))}
                className="mt-1 font-sans"
              />
            </div>

            <div>
              <Label htmlFor="budget-range" className="text-xs font-sans font-medium">Budget Range</Label>
              <Input
                id="budget-range"
                placeholder="e.g. INR 15-20 Crore"
                value={formData.budgetRange}
                onChange={(e) => setFormData((prev) => ({ ...prev, budgetRange: e.target.value }))}
                className="mt-1 font-sans"
              />
            </div>

            <div>
              <Label htmlFor="objectives" className="text-xs font-sans font-medium">Key Objectives</Label>
              <Textarea
                id="objectives"
                placeholder="Describe your launch goals, target market share, positioning..."
                value={formData.objectives}
                onChange={(e) => setFormData((prev) => ({ ...prev, objectives: e.target.value }))}
                rows={4}
                className="mt-1 font-sans"
              />
            </div>

            <Button
              onClick={handleGenerate}
              disabled={loading || !formData.productName.trim()}
              className="w-full font-sans"
            >
              {loading ? (
                <>
                  <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                  Generating...
                </>
              ) : (
                <>
                  <Rocket className="w-4 h-4 mr-2" />
                  Generate GTM Plan
                </>
              )}
            </Button>
          </div>
        </div>
      </div>

      <div className="flex-1 flex flex-col overflow-hidden">
        <ScrollArea className="flex-1">
          <div className="p-5 space-y-4">
            {error && <StatusMessage type="error" message={error} />}

            {loading && !gtmResult && (
              <div className="space-y-4">
                {[1, 2, 3].map((n) => (
                  <Card key={n}>
                    <CardContent className="p-5 space-y-3">
                      <div className="h-4 w-40 bg-muted animate-pulse rounded" />
                      <div className="space-y-2">
                        <div className="h-3 w-full bg-muted animate-pulse rounded" />
                        <div className="h-3 w-4/5 bg-muted animate-pulse rounded" />
                        <div className="h-3 w-3/5 bg-muted animate-pulse rounded" />
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>
            )}

            {!gtmResult && !loading && (
              <div className="flex flex-col items-center justify-center h-full min-h-[400px] text-center">
                <Rocket className="w-12 h-12 text-muted-foreground/30 mb-4" />
                <h3 className="text-lg font-serif font-semibold mb-1">GTM Plan Output</h3>
                <p className="text-sm text-muted-foreground font-sans max-w-md">
                  Fill in the product details and click &quot;Generate GTM Plan&quot; to create a comprehensive go-to-market strategy powered by your document knowledge base.
                </p>
              </div>
            )}

            {gtmResult && (
              <>
                <div className="flex items-center justify-between">
                  <h2 className="text-lg font-bold font-serif">GTM Strategy Plan</h2>
                  {pdfUrl && (
                    <a href={pdfUrl} target="_blank" rel="noopener noreferrer">
                      <Button variant="outline" size="sm" className="font-sans">
                        <FiDownload className="w-4 h-4 mr-1.5" />
                        Download PDF
                      </Button>
                    </a>
                  )}
                </div>

                {sectionConfig.map((sec) => {
                  const content = gtmResult[sec.key]
                  if (!content) return null
                  const isOpen = openSections[sec.key] ?? false

                  return (
                    <Collapsible key={sec.key} open={isOpen} onOpenChange={() => toggleSection(sec.key)}>
                      <Card>
                        <CollapsibleTrigger asChild>
                          <button className="w-full flex items-center justify-between p-4 hover:bg-secondary/30 transition-colors rounded-t-lg">
                            <div className="flex items-center gap-2.5">
                              <span className="text-primary">{sec.icon}</span>
                              <span className="text-sm font-semibold font-serif">{sec.label}</span>
                            </div>
                            {isOpen ? (
                              <ChevronUp className="w-4 h-4 text-muted-foreground" />
                            ) : (
                              <ChevronDown className="w-4 h-4 text-muted-foreground" />
                            )}
                          </button>
                        </CollapsibleTrigger>
                        <CollapsibleContent>
                          <CardContent className="pt-0 pb-4 px-4">
                            <Separator className="mb-3" />
                            {renderMarkdown(content)}
                          </CardContent>
                        </CollapsibleContent>
                      </Card>
                    </Collapsible>
                  )
                })}

                {Array.isArray(gtmResult?.citations) && gtmResult.citations.length > 0 && (
                  <Card>
                    <CardContent className="p-4">
                      <h4 className="text-sm font-semibold font-serif mb-2">Sources & Citations</h4>
                      <div className="flex flex-wrap gap-1.5">
                        {gtmResult.citations.map((cit, i) => (
                          <CitationBadge key={i} citation={cit} />
                        ))}
                      </div>
                    </CardContent>
                  </Card>
                )}

                <Card>
                  <CardContent className="p-4">
                    <h4 className="text-sm font-semibold font-serif mb-2">Refine Your Plan</h4>
                    <div className="flex gap-2">
                      <Input
                        placeholder="e.g. Focus more on digital channels, increase budget for tier-2..."
                        value={refineInput}
                        onChange={(e) => setRefineInput(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            e.preventDefault()
                            handleRefine()
                          }
                        }}
                        disabled={loading}
                        className="flex-1 font-sans"
                      />
                      <Button onClick={handleRefine} disabled={loading || !refineInput.trim()} className="font-sans">
                        {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : 'Refine'}
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              </>
            )}
          </div>
        </ScrollArea>
      </div>
    </div>
  )
}

// ─── Analytics Chat Screen ───
function AnalyticsChatScreen({ sampleData }: { sampleData: boolean }) {
  const [messages, setMessages] = useState<ChatMessage[]>([])
  const [input, setInput] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [sessionId] = useState(() => generateId())
  const scrollRef = useRef<HTMLDivElement>(null)

  const displayMessages = sampleData && messages.length === 0 ? SAMPLE_ANALYTICS_MESSAGES : messages

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight
    }
  }, [displayMessages, loading])

  const handleSend = useCallback(async () => {
    const trimmed = input.trim()
    if (!trimmed || loading) return

    setError(null)
    const userMsg: ChatMessage = {
      id: generateId(),
      role: 'user',
      content: trimmed,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    }
    setMessages((prev) => [...prev, userMsg])
    setInput('')
    setLoading(true)

    try {
      const result = await callAIAgent(trimmed, ANALYTICS_QUERY_AGENT_ID, { session_id: sessionId })
      if (result.success) {
        const data = result?.response?.result ?? {}
        const analysis = typeof data?.analysis === 'string' ? data.analysis : ''
        const dataPoints = Array.isArray(data?.data_points) ? data.data_points : []
        const sources = Array.isArray(data?.sources) ? data.sources : []
        const trends = Array.isArray(data?.trends) ? data.trends : []
        const agentMsg: ChatMessage = {
          id: generateId(),
          role: 'agent',
          content: analysis,
          timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
          data: { analysis, data_points: dataPoints, sources, trends },
        }
        setMessages((prev) => [...prev, agentMsg])
      } else {
        setError(result?.error ?? 'Failed to get analytics response.')
      }
    } catch (err) {
      setError('Network error. Please check your connection.')
    } finally {
      setLoading(false)
    }
  }, [input, loading, sessionId])

  return (
    <div className="flex flex-col h-full">
      <div ref={scrollRef} className="flex-1 overflow-y-auto p-5 space-y-4">
        {displayMessages.length === 0 && !loading && (
          <div className="flex flex-col items-center justify-center h-full text-center">
            <BarChart3 className="w-12 h-12 text-muted-foreground/30 mb-4" />
            <h3 className="text-lg font-serif font-semibold mb-1">Live Analytics Queries</h3>
            <p className="text-sm text-muted-foreground font-sans max-w-sm">
              Ask questions about market data, trends, and competitive intelligence. Get real-time analytics with data points and sources.
            </p>
          </div>
        )}

        {displayMessages.map((msg) => (
          <div key={msg.id} className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}>
            <div className="max-w-[85%]">
              <div className={`rounded-xl px-4 py-3 ${msg.role === 'user' ? 'bg-primary text-primary-foreground' : 'bg-card border border-border/50 shadow-sm'}`}>
                {msg.role === 'user' ? (
                  <p className="text-sm font-sans">{msg.content}</p>
                ) : (
                  <div className="space-y-4">
                    {msg.data && 'analysis' in msg.data && (
                      <>
                        {renderMarkdown((msg.data as AnalyticsResponse)?.analysis ?? '')}

                        {Array.isArray((msg.data as AnalyticsResponse)?.data_points) &&
                          (msg.data as AnalyticsResponse).data_points.length > 0 && (
                            <div className="mt-3">
                              <p className="text-xs font-semibold text-muted-foreground mb-2 font-sans uppercase tracking-wider">Key Data Points</p>
                              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                                {(msg.data as AnalyticsResponse).data_points.map((dp, dpi) => (
                                  <div key={dpi} className="p-2.5 rounded-lg bg-secondary/50 border border-border/30">
                                    <p className="text-xs text-muted-foreground font-sans">{dp?.metric ?? ''}</p>
                                    <p className="text-sm font-semibold font-sans mt-0.5">{dp?.value ?? ''}</p>
                                    <div className="flex items-center justify-between mt-1">
                                      <span className="text-[10px] text-muted-foreground">{dp?.source ?? ''}</span>
                                      <span className="text-[10px] text-muted-foreground">{dp?.date ?? ''}</span>
                                    </div>
                                  </div>
                                ))}
                              </div>
                            </div>
                          )}

                        {Array.isArray((msg.data as AnalyticsResponse)?.sources) &&
                          (msg.data as AnalyticsResponse).sources.length > 0 && (
                            <div className="mt-3">
                              <p className="text-xs font-semibold text-muted-foreground mb-2 font-sans uppercase tracking-wider">Sources</p>
                              <div className="space-y-2">
                                {(msg.data as AnalyticsResponse).sources.map((src, si) => (
                                  <a
                                    key={si}
                                    href={src?.url ?? '#'}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="block p-2.5 rounded-lg border border-border/30 hover:bg-secondary/40 transition-colors"
                                  >
                                    <div className="flex items-start gap-2">
                                      <ExternalLink className="w-3.5 h-3.5 text-primary mt-0.5 flex-shrink-0" />
                                      <div className="min-w-0">
                                        <p className="text-xs font-medium font-sans">{src?.title ?? ''}</p>
                                        <p className="text-[11px] text-muted-foreground mt-0.5 line-clamp-2">{src?.snippet ?? ''}</p>
                                      </div>
                                    </div>
                                  </a>
                                ))}
                              </div>
                            </div>
                          )}

                        {Array.isArray((msg.data as AnalyticsResponse)?.trends) &&
                          (msg.data as AnalyticsResponse).trends.length > 0 && (
                            <div className="mt-3 pt-3 border-t border-border/30">
                              <p className="text-xs font-semibold text-muted-foreground mb-2 font-sans uppercase tracking-wider">Trends Identified</p>
                              <div className="flex flex-wrap gap-1.5">
                                {(msg.data as AnalyticsResponse).trends.map((trend, ti) => (
                                  <span
                                    key={ti}
                                    className="inline-flex items-center gap-1 px-2.5 py-1 text-xs rounded-full bg-primary/10 text-primary border border-primary/20 font-sans"
                                  >
                                    <FiTrendingUp className="w-3 h-3" />
                                    {typeof trend === 'string' ? trend : ''}
                                  </span>
                                ))}
                              </div>
                            </div>
                          )}
                      </>
                    )}
                    {msg.content && !msg.data && renderMarkdown(msg.content)}
                  </div>
                )}
              </div>
              <p className="text-xs text-muted-foreground mt-1 px-1 font-sans">{msg.timestamp}</p>
            </div>
          </div>
        ))}

        {loading && (
          <div className="flex justify-start">
            <div className="bg-card border border-border/50 rounded-xl shadow-sm">
              <TypingIndicator />
            </div>
          </div>
        )}
      </div>

      {error && (
        <div className="px-5 pb-2">
          <StatusMessage type="error" message={error} />
        </div>
      )}

      <div className="p-4 border-t border-border/50 bg-card">
        <div className="flex gap-2">
          <Input
            placeholder="Query market analytics, trends, competitive data..."
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault()
                handleSend()
              }
            }}
            disabled={loading}
            className="flex-1 font-sans"
          />
          <Button onClick={handleSend} disabled={loading || !input.trim()} className="font-sans">
            {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <FiBarChart2 className="w-4 h-4" />}
            <span className="ml-2 hidden sm:inline">Query</span>
          </Button>
        </div>
      </div>
    </div>
  )
}

// ─── Document Library Screen ───
function DocumentLibraryScreen({ sampleData }: { sampleData: boolean }) {
  const [documents, setDocuments] = useState<RAGDocument[]>([])
  const [docsLoading, setDocsLoading] = useState(false)
  const [docsError, setDocsError] = useState<string | null>(null)
  const [uploadStatus, setUploadStatus] = useState<{ type: 'success' | 'error' | 'processing'; message: string } | null>(null)
  const [showUploadZone, setShowUploadZone] = useState(false)
  const [uploading, setUploading] = useState(false)
  const [uploadProgress, setUploadProgress] = useState(0)
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid')
  const [filterCategory, setFilterCategory] = useState('All')
  const [dragActive, setDragActive] = useState(false)
  const fileInputRef = useRef<HTMLInputElement>(null)
  const hasFetchedRef = useRef(false)

  const displayDocs = sampleData && documents.length === 0 ? SAMPLE_DOCS : documents

  useEffect(() => {
    if (!sampleData && !hasFetchedRef.current) {
      hasFetchedRef.current = true
      loadDocuments()
    }
  }, [sampleData])

  const loadDocuments = async () => {
    setDocsLoading(true)
    setDocsError(null)
    try {
      const result = await getDocuments(RAG_ID)
      if (result.success && Array.isArray(result.documents)) {
        setDocuments(result.documents)
      } else {
        setDocsError(result?.error ?? 'Failed to load documents')
      }
    } catch (err) {
      setDocsError('Network error loading documents')
    } finally {
      setDocsLoading(false)
    }
  }

  const handleFileUpload = async (files: FileList | File[]) => {
    const fileArray = Array.from(files)
    if (fileArray.length === 0) return

    setUploading(true)
    setUploadStatus({ type: 'processing', message: `Uploading ${fileArray.length} file(s)...` })
    setUploadProgress(0)

    let successCount = 0
    let failCount = 0

    for (let i = 0; i < fileArray.length; i++) {
      const file = fileArray[i]
      try {
        const result = await uploadAndTrainDocument(RAG_ID, file)
        if (result.success) {
          successCount++
        } else {
          failCount++
        }
      } catch {
        failCount++
      }
      setUploadProgress(Math.round(((i + 1) / fileArray.length) * 100))
    }

    setUploading(false)
    setShowUploadZone(false)

    if (failCount === 0) {
      setUploadStatus({ type: 'success', message: `Successfully uploaded ${successCount} file(s). Training in progress.` })
    } else {
      setUploadStatus({ type: 'error', message: `${successCount} uploaded, ${failCount} failed.` })
    }

    await loadDocuments()
    setTimeout(() => setUploadStatus(null), 5000)
  }

  const handleDelete = async (fileName: string) => {
    if (!fileName) return
    try {
      const result = await deleteDocuments(RAG_ID, [fileName])
      if (result.success) {
        setDocuments((prev) => prev.filter((d) => d.fileName !== fileName))
        setUploadStatus({ type: 'success', message: `Deleted ${fileName}` })
        setTimeout(() => setUploadStatus(null), 3000)
      } else {
        setUploadStatus({ type: 'error', message: result?.error ?? 'Failed to delete document' })
      }
    } catch {
      setUploadStatus({ type: 'error', message: 'Network error deleting document' })
    }
  }

  const handleDrag = (e: React.DragEvent) => {
    e.preventDefault()
    e.stopPropagation()
    if (e.type === 'dragenter' || e.type === 'dragover') {
      setDragActive(true)
    } else if (e.type === 'dragleave') {
      setDragActive(false)
    }
  }

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault()
    e.stopPropagation()
    setDragActive(false)
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      handleFileUpload(e.dataTransfer.files)
    }
  }

  const getStatusColor = (status?: string) => {
    switch (status) {
      case 'active':
        return 'bg-green-100 text-green-800'
      case 'processing':
        return 'bg-amber-100 text-amber-800'
      case 'failed':
        return 'bg-red-100 text-red-800'
      default:
        return 'bg-gray-100 text-gray-800'
    }
  }

  const getStatusLabel = (status?: string) => {
    switch (status) {
      case 'active':
        return 'Indexed'
      case 'processing':
        return 'Processing'
      case 'failed':
        return 'Error'
      default:
        return 'Unknown'
    }
  }

  return (
    <div className="p-6 space-y-5 overflow-y-auto h-full">
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold font-serif">Document Library</h2>
          <p className="text-xs text-muted-foreground font-sans">Manage your knowledge base documents</p>
        </div>
        <div className="flex items-center gap-2">
          <Button onClick={() => setShowUploadZone(!showUploadZone)} className="font-sans">
            <FiUpload className="w-4 h-4 mr-1.5" />
            Upload Documents
          </Button>
          <div className="flex border border-border rounded-lg">
            <button
              onClick={() => setViewMode('grid')}
              className={`p-2 rounded-l-lg transition-colors ${viewMode === 'grid' ? 'bg-primary text-primary-foreground' : 'hover:bg-secondary'}`}
            >
              <FiGrid className="w-4 h-4" />
            </button>
            <button
              onClick={() => setViewMode('list')}
              className={`p-2 rounded-r-lg transition-colors ${viewMode === 'list' ? 'bg-primary text-primary-foreground' : 'hover:bg-secondary'}`}
            >
              <FiList className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      <div className="flex gap-2 flex-wrap">
        {['All', 'Marketing', 'R&D', 'Supply Chain'].map((cat) => (
          <button
            key={cat}
            onClick={() => setFilterCategory(cat)}
            className={`px-3 py-1.5 text-xs rounded-full font-sans border transition-colors ${filterCategory === cat ? 'bg-primary text-primary-foreground border-primary' : 'border-border hover:bg-secondary'}`}
          >
            {cat}
          </button>
        ))}
      </div>

      {uploadStatus && <StatusMessage type={uploadStatus.type} message={uploadStatus.message} />}

      {showUploadZone && (
        <div
          onDragEnter={handleDrag}
          onDragLeave={handleDrag}
          onDragOver={handleDrag}
          onDrop={handleDrop}
          className={`border-2 border-dashed rounded-xl p-8 text-center transition-colors ${dragActive ? 'border-primary bg-primary/5' : 'border-border'}`}
        >
          <FiUpload className="w-8 h-8 mx-auto text-muted-foreground mb-3" />
          <h4 className="text-sm font-semibold font-sans mb-1">Drag and drop files here</h4>
          <p className="text-xs text-muted-foreground font-sans mb-3">Supports PDF, DOCX, and TXT files</p>
          <Button
            variant="outline"
            size="sm"
            className="font-sans"
            onClick={() => fileInputRef.current?.click()}
            disabled={uploading}
          >
            {uploading ? (
              <>
                <Loader2 className="w-4 h-4 mr-1.5 animate-spin" /> Uploading...
              </>
            ) : (
              'Browse Files'
            )}
          </Button>
          <input
            ref={fileInputRef}
            type="file"
            multiple
            accept=".pdf,.docx,.txt"
            onChange={(e) => {
              if (e.target.files) handleFileUpload(e.target.files)
            }}
            className="hidden"
          />
          {uploading && (
            <div className="mt-4 max-w-xs mx-auto">
              <Progress value={uploadProgress} className="h-2" />
              <p className="text-xs text-muted-foreground mt-1 font-sans">{uploadProgress}% complete</p>
            </div>
          )}
        </div>
      )}

      {docsLoading && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {[1, 2, 3].map((n) => (
            <Card key={n}>
              <CardContent className="p-4 space-y-3">
                <div className="h-5 w-5 bg-muted animate-pulse rounded" />
                <div className="h-4 w-3/4 bg-muted animate-pulse rounded" />
                <div className="h-3 w-1/2 bg-muted animate-pulse rounded" />
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {docsError && <StatusMessage type="error" message={docsError} />}

      {!docsLoading && viewMode === 'grid' && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {displayDocs.length > 0 ? (
            displayDocs.map((doc, i) => (
              <Card key={i} className="hover:shadow-md transition-shadow">
                <CardContent className="p-4">
                  <div className="flex items-start justify-between">
                    <div className="p-2 rounded-lg bg-primary/10 text-primary">
                      <FiFileText className="w-5 h-5" />
                    </div>
                    <span className={`text-[10px] px-2 py-0.5 rounded-full font-sans ${getStatusColor(doc?.status)}`}>
                      {getStatusLabel(doc?.status)}
                    </span>
                  </div>
                  <div className="mt-3">
                    <p className="text-sm font-medium font-sans truncate" title={doc?.fileName ?? ''}>
                      {doc?.fileName ?? 'Unknown'}
                    </p>
                    <div className="flex items-center justify-between mt-2">
                      <span className="text-xs text-muted-foreground font-sans">{doc?.uploadedAt ?? ''}</span>
                      <Badge variant="outline" className="text-[10px] font-sans uppercase">{doc?.fileType ?? ''}</Badge>
                    </div>
                  </div>
                  {!sampleData && (
                    <div className="mt-3 pt-3 border-t border-border/30">
                      <Button
                        variant="ghost"
                        size="sm"
                        className="text-destructive hover:text-destructive hover:bg-destructive/10 text-xs font-sans w-full"
                        onClick={() => handleDelete(doc?.fileName ?? '')}
                      >
                        <FiTrash2 className="w-3.5 h-3.5 mr-1" />
                        Delete
                      </Button>
                    </div>
                  )}
                </CardContent>
              </Card>
            ))
          ) : (
            <div className="col-span-full text-center py-12">
              <FolderOpen className="w-10 h-10 mx-auto text-muted-foreground/30 mb-3" />
              <p className="text-sm text-muted-foreground font-sans">No documents found</p>
              <Button variant="outline" size="sm" className="mt-3 font-sans" onClick={() => setShowUploadZone(true)}>
                Upload your first document
              </Button>
            </div>
          )}
        </div>
      )}

      {!docsLoading && viewMode === 'list' && (
        <Card>
          <CardContent className="p-0">
            {displayDocs.length > 0 ? (
              <div className="divide-y divide-border/50">
                {displayDocs.map((doc, i) => (
                  <div key={i} className="flex items-center justify-between p-3.5 hover:bg-secondary/30 transition-colors">
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="p-1.5 rounded bg-primary/10 text-primary flex-shrink-0">
                        <FiFileText className="w-4 h-4" />
                      </div>
                      <div className="min-w-0">
                        <p className="text-sm font-sans truncate">{doc?.fileName ?? 'Unknown'}</p>
                        <p className="text-xs text-muted-foreground font-sans">{doc?.uploadedAt ?? ''}</p>
                      </div>
                    </div>
                    <div className="flex items-center gap-3 flex-shrink-0">
                      <Badge variant="outline" className="text-[10px] font-sans uppercase">{doc?.fileType ?? ''}</Badge>
                      <span className={`text-[10px] px-2 py-0.5 rounded-full font-sans ${getStatusColor(doc?.status)}`}>
                        {getStatusLabel(doc?.status)}
                      </span>
                      {!sampleData && (
                        <button
                          onClick={() => handleDelete(doc?.fileName ?? '')}
                          className="p-1.5 rounded hover:bg-destructive/10 text-muted-foreground hover:text-destructive transition-colors"
                        >
                          <FiTrash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="text-center py-12">
                <FolderOpen className="w-10 h-10 mx-auto text-muted-foreground/30 mb-3" />
                <p className="text-sm text-muted-foreground font-sans">No documents found</p>
              </div>
            )}
          </CardContent>
        </Card>
      )}
    </div>
  )
}

// ─── Agent Status Panel ───
function AgentStatusPanel({ activeAgentId }: { activeAgentId: string | null }) {
  return (
    <Card>
      <CardContent className="p-4">
        <h4 className="text-xs font-semibold text-muted-foreground mb-3 font-sans uppercase tracking-wider">AI Agents</h4>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
          {AGENTS.map((agent) => (
            <div
              key={agent.id}
              className={`flex items-center gap-2.5 p-2.5 rounded-lg border transition-colors ${activeAgentId === agent.id ? 'border-primary bg-primary/5' : 'border-border/30 bg-secondary/20'}`}
            >
              <div className={`w-2 h-2 rounded-full flex-shrink-0 ${activeAgentId === agent.id ? 'bg-green-500 animate-pulse' : 'bg-muted-foreground/30'}`} />
              <div className="min-w-0">
                <p className="text-xs font-medium font-sans truncate">{agent.name}</p>
                <p className="text-[10px] text-muted-foreground truncate">{agent.purpose}</p>
              </div>
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  )
}

// ─── Screen Titles ───
const SCREEN_TITLES: Record<Screen, string> = {
  dashboard: 'Trivision Intelligence',
  insights: 'Ask Insights',
  gtm: 'GTM Planner',
  analytics: 'Live Analytics',
  documents: 'Document Library',
}

// ─── Main Page ───
export default function Page() {
  const [activeScreen, setActiveScreen] = useState<Screen>('dashboard')
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false)
  const [sampleData, setSampleData] = useState(false)
  const [activeAgentId, setActiveAgentId] = useState<string | null>(null)

  useEffect(() => {
    switch (activeScreen) {
      case 'insights':
        setActiveAgentId(DOC_INTELLIGENCE_AGENT_ID)
        break
      case 'gtm':
        setActiveAgentId(GTM_STRATEGY_AGENT_ID)
        break
      case 'analytics':
        setActiveAgentId(ANALYTICS_QUERY_AGENT_ID)
        break
      default:
        setActiveAgentId(null)
    }
  }, [activeScreen])

  return (
    <PageErrorBoundary>
      <div className="min-h-screen bg-background text-foreground flex">
        <div className="hidden lg:block flex-shrink-0">
          <SidebarNav
            active={activeScreen}
            onNavigate={setActiveScreen}
            collapsed={sidebarCollapsed}
            onToggle={() => setSidebarCollapsed(!sidebarCollapsed)}
          />
        </div>

        <div className="flex-1 flex flex-col min-w-0 h-screen">
          <HeaderBar
            title={SCREEN_TITLES[activeScreen]}
            onMenuToggle={() => setSidebarCollapsed(!sidebarCollapsed)}
            sampleData={sampleData}
            onSampleToggle={setSampleData}
          />

          <div className="lg:hidden border-b border-border/50 bg-card overflow-x-auto">
            <div className="flex px-2 py-1.5 gap-1 min-w-max">
              {([
                { key: 'dashboard' as Screen, label: 'Dashboard', icon: <Home className="w-4 h-4" /> },
                { key: 'insights' as Screen, label: 'Insights', icon: <MessageCircle className="w-4 h-4" /> },
                { key: 'gtm' as Screen, label: 'GTM', icon: <Rocket className="w-4 h-4" /> },
                { key: 'analytics' as Screen, label: 'Analytics', icon: <BarChart3 className="w-4 h-4" /> },
                { key: 'documents' as Screen, label: 'Docs', icon: <FolderOpen className="w-4 h-4" /> },
              ]).map((item) => (
                <button
                  key={item.key}
                  onClick={() => setActiveScreen(item.key)}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-sans whitespace-nowrap transition-colors ${activeScreen === item.key ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:bg-secondary'}`}
                >
                  {item.icon}
                  {item.label}
                </button>
              ))}
            </div>
          </div>

          <main className="flex-1 overflow-hidden">
            {activeScreen === 'dashboard' && (
              <DashboardScreen sampleData={sampleData} onNavigate={setActiveScreen} />
            )}
            {activeScreen === 'insights' && <InsightsChatScreen sampleData={sampleData} />}
            {activeScreen === 'gtm' && <GTMPlannerScreen sampleData={sampleData} />}
            {activeScreen === 'analytics' && <AnalyticsChatScreen sampleData={sampleData} />}
            {activeScreen === 'documents' && <DocumentLibraryScreen sampleData={sampleData} />}
          </main>
        </div>
      </div>
    </PageErrorBoundary>
  )
}
