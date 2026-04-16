import { useState, useEffect, useRef } from 'react'
import {
  ChakraProvider, Box, Container, VStack, HStack, Text, Input, Textarea,
  Select, Button, Badge, Card, CardBody,
  Modal, ModalOverlay, ModalContent, ModalHeader, ModalBody, ModalCloseButton,
  useDisclosure, Spinner, Tab, Tabs, TabList, TabPanels, TabPanel,
  Stat, StatLabel, StatNumber, StatGroup, Progress, useToast, Flex, Heading,
  extendTheme, Alert, AlertIcon, SimpleGrid, Tooltip
} from '@chakra-ui/react'
import { collection, addDoc, onSnapshot, updateDoc, doc, query, orderBy } from 'firebase/firestore'
import { signInWithEmailAndPassword, signOut, onAuthStateChanged } from 'firebase/auth'
import { PieChart, Pie, Cell, Tooltip as RechartsTooltip, Legend, BarChart, Bar, XAxis, YAxis, ResponsiveContainer } from 'recharts'
import { db, auth } from './firebase'

const theme = extendTheme({
  colors: { brand: { 500: '#2C9E9E', 600: '#1a8a8a' } }
})

const GROQ_API_KEY = import.meta.env.VITE_GROQ_API_KEY

const TOPICS = [
  'Road Infrastructure', 'Water & Sanitation', 'Electricity & Energy',
  'Education Policy', 'Healthcare Services', 'Public Transport',
  'Waste Management', 'Housing & Urban Planning', 'Security & Safety',
  'Environment & Green Spaces',
]

const NEIGHBOURHOODS = [
  'Kimironko', 'Remera', 'Kacyiru', 'Kibagabaga', 'Gisozi', 'Jabana', 'Jali',
  'Gasabo', 'Bumbogo', 'Rusororo', 'Nduba', 'Rutunga', 'Ndera', 'Kinyinya',
  'Gatsata', 'Gikomero', 'Nyamirambo', 'Muhima', 'Nyabugogo', 'Gitega',
  'Biryogo', 'Mageragere', 'Rwezamenyo', 'Kimisagara', 'Nyakabanda', 'Kiyovu',
  'Nyarugunge', 'Kamuhoza', 'Gikondo', 'Kanombe', 'Kicukiro', 'Niboye',
  'Kagarama', 'Gatenga', 'Masaka', 'Busanza', 'Kigarama', 'Gahanga', 'Sonatubes'
]

const COORDS: Record<string, [number, number]> = {
  'Kimironko': [-1.9441, 30.1167], 'Remera': [-1.9500, 30.1100], 'Kacyiru': [-1.9358, 30.0619],
  'Kibagabaga': [-1.9300, 30.1200], 'Gisozi': [-1.9200, 30.0800], 'Jabana': [-1.8900, 30.1300],
  'Jali': [-1.8800, 30.1400], 'Gasabo': [-1.9100, 30.1000], 'Bumbogo': [-1.8700, 30.0900],
  'Rusororo': [-1.8600, 30.1100], 'Nduba': [-1.8500, 30.0700], 'Rutunga': [-1.9000, 30.0600],
  'Ndera': [-1.9200, 30.1400], 'Kinyinya': [-1.9100, 30.1300], 'Gatsata': [-1.9300, 30.0500],
  'Gikomero': [-1.8800, 30.1600], 'Nyamirambo': [-1.9900, 30.0400], 'Muhima': [-1.9600, 30.0500],
  'Nyabugogo': [-1.9500, 30.0600], 'Gitega': [-1.9700, 30.0550], 'Biryogo': [-1.9650, 30.0480],
  'Mageragere': [-2.0100, 30.0300], 'Rwezamenyo': [-1.9800, 30.0350], 'Kimisagara': [-1.9750, 30.0450],
  'Nyakabanda': [-1.9850, 30.0500], 'Kiyovu': [-1.9550, 30.0580], 'Nyarugunge': [-1.9400, 30.1050],
  'Kamuhoza': [-1.9950, 30.0550], 'Gikondo': [-1.9900, 30.0750], 'Kanombe': [-1.9700, 30.1300],
  'Kicukiro': [-2.0000, 30.0900], 'Niboye': [-2.0100, 30.0800], 'Kagarama': [-2.0050, 30.1000],
  'Gatenga': [-2.0150, 30.0950], 'Masaka': [-2.0300, 30.0850], 'Busanza': [-2.0200, 30.1100],
  'Kigarama': [-1.9800, 30.1200], 'Gahanga': [-2.0250, 30.0700], 'Sonatubes': [-1.9950, 30.0650]
}

interface Feedback {
  id: string
  title: string
  topic: string
  neighbourhood: string
  opinion: string
  sentiment: string
  aiSummary: string
  suggestedAction: string
  contactName: string
  contactPhone: string
  contactEmail: string
  photoBase64: string
  createdAt: string
  status: string
  adminComment: string
  isNew?: boolean
}

interface ChatMessage {
  role: 'user' | 'assistant'
  content: string
}

export default function App() {
  const [feedbacks, setFeedbacks] = useState<Feedback[]>([])
  const [title, setTitle] = useState('')
  const [topic, setTopic] = useState('')
  const [neighbourhood, setNeighbourhood] = useState('')
  const [opinion, setOpinion] = useState('')
  const [contactName, setContactName] = useState('')
  const [contactPhone, setContactPhone] = useState('')
  const [contactEmail, setContactEmail] = useState('')
  const [photoBase64, setPhotoBase64] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [isListening, setIsListening] = useState(false)
  const [submittedId, setSubmittedId] = useState('')
  const [trackingId, setTrackingId] = useState('')
  const [trackResult, setTrackResult] = useState<Feedback | null>(null)
  const [adminEmail, setAdminEmail] = useState('')
  const [adminPassword, setAdminPassword] = useState('')
  const [isAdmin, setIsAdmin] = useState(false)
  const [isLoggingIn, setIsLoggingIn] = useState(false)
  const [adminComments, setAdminComments] = useState<Record<string, string>>({})
  const [filterTopic, setFilterTopic] = useState('')
  const [filterNeighbourhood, setFilterNeighbourhood] = useState('')
  const [filterStatus, setFilterStatus] = useState('')
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([
    { role: 'assistant', content: 'Hello! I can help you understand government decisions and express your civic opinion. How can I help?' }
  ])
  const [chatInput, setChatInput] = useState('')
  const [isChatting, setIsChatting] = useState(false)
  const [trendAnalysis, setTrendAnalysis] = useState('')
  const [isAnalyzing, setIsAnalyzing] = useState(false)
  const [showMap, setShowMap] = useState(true)
  const [language, setLanguage] = useState<'EN' | 'RW'>('EN')
  const [activeTab, setActiveTab] = useState(0)
  const [seenIds, setSeenIds] = useState<Set<string>>(new Set())
  const mapRef = useRef<unknown>(null)
  const mapInitialized = useRef(false)
  const { isOpen: isAdminOpen, onOpen: onAdminOpen, onClose: onAdminClose } = useDisclosure()
  const toast = useToast()

  const T = {
    EN: {
      title: 'Civic Voice',
      subtitle: 'Your opinion shapes Kigali. AI analyzes and routes feedback to leaders.',
      submitTitle: 'Share Your Opinion',
      topicLabel: 'Government Topic *',
      neighbourhoodLabel: 'Your Neighbourhood *',
      titleLabel: 'Feedback Title *',
      opinionLabel: 'Your Opinion *',
      submitBtn: 'Submit Feedback',
      trackBtn: 'Track My Feedback',
      chatTitle: 'AI Assistant',
    },
    RW: {
      title: "Ijwi ry'Abaturage",
      subtitle: 'Ibitekerezo byawe bigena ejo hazaza ha Kigali.',
      submitTitle: 'Sangira Igitekerezo Cyawe',
      topicLabel: 'Icyemezo cya leta *',
      neighbourhoodLabel: 'Akarere kawe *',
      titleLabel: "Umutwe w'igitekerezo *",
      opinionLabel: 'Igitekerezo cyawe *',
      submitBtn: 'Ohereza Igitekerezo',
      trackBtn: 'Kurikirana Igitekerezo Cyanjye',
      chatTitle: 'Umufasha wa AI',
    }
  }

  const t = T[language]

  useEffect(() => {
    const q = query(collection(db, 'feedbacks'), orderBy('createdAt', 'desc'))
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const data = snapshot.docs.map(d => ({ id: d.id, ...d.data() } as Feedback))
      setFeedbacks(data)
    })
    return () => unsubscribe()
  }, [])

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (user) => setIsAdmin(!!user))
    return () => unsubscribe()
  }, [])

  useEffect(() => {
    if (document.getElementById('leaflet-css')) return
    const link = document.createElement('link')
    link.id = 'leaflet-css'
    link.rel = 'stylesheet'
    link.href = 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.css'
    document.head.appendChild(link)
    if (document.getElementById('leaflet-js')) return
    const script = document.createElement('script')
    script.id = 'leaflet-js'
    script.src = 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.js'
    document.head.appendChild(script)
  }, [])

  useEffect(() => {
    if (!isAdmin || !showMap || activeTab !== 3) return
    const tryInitMap = () => {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const L = (window as any).L
      if (!L) { setTimeout(tryInitMap, 500); return }
      const mapEl = document.getElementById('admin-map')
      if (!mapEl) { setTimeout(tryInitMap, 500); return }
      if (mapInitialized.current && mapRef.current) {
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        ;(mapRef.current as any).remove()
        mapRef.current = null
        mapInitialized.current = false
      }
      mapEl.innerHTML = ''
      const map = L.map(mapEl).setView([-1.9706, 30.1044], 12)
      L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        attribution: '© OpenStreetMap contributors'
      }).addTo(map)
      feedbacks.forEach((f) => {
        const coords = COORDS[f.neighbourhood]
        if (!coords) return
        const color = f.sentiment === 'Support' ? '#48BB78' : f.sentiment === 'Oppose' ? '#FC8181' : '#F6AD55'
        const marker = L.circleMarker(coords, { radius: 12, color, fillColor: color, fillOpacity: 0.85, weight: 2 })
        marker.addTo(map)
        marker.bindPopup(`
          <div style="min-width:200px;font-family:sans-serif">
            <b style="font-size:14px">${f.title}</b><br/>
            <span style="color:#666;font-size:12px">${f.neighbourhood} · ${f.topic}</span><br/>
            <span style="color:${color};font-weight:bold">${f.sentiment}</span> · ${f.status}<br/>
            <small style="color:#999">${new Date(f.createdAt).toLocaleDateString()}</small>
          </div>
        `)
      })
      mapRef.current = map
      mapInitialized.current = true
    }
    setTimeout(tryInitMap, 800)
  }, [isAdmin, showMap, activeTab, feedbacks])

  const handlePhotoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    const reader = new FileReader()
    reader.onload = () => setPhotoBase64(reader.result as string)
    reader.readAsDataURL(file)
  }

  const handleVoiceInput = () => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const SR = (window as any).webkitSpeechRecognition || (window as any).SpeechRecognition
    if (!SR) {
      toast({ title: 'Voice not supported. Use Chrome.', status: 'warning', duration: 3000 })
      return
    }
    const recognition = new SR()
    recognition.lang = language === 'RW' ? 'rw-RW' : 'en-US'
    recognition.onstart = () => setIsListening(true)
    recognition.onend = () => setIsListening(false)
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    recognition.onresult = (event: any) => {
      setOpinion(prev => prev + ' ' + event.results[0][0].transcript)
    }
    recognition.start()
  }

  const analyzeWithAI = async (feedbackTitle: string, feedbackTopic: string, feedbackOpinion: string) => {
    const prompt = `You are analyzing citizen feedback for the Kigali city government in Rwanda.
Feedback Title: ${feedbackTitle}
Topic: ${feedbackTopic}
Opinion: ${feedbackOpinion}
Respond ONLY with a JSON object (no markdown, no extra text):
{
  "sentiment": "Support" or "Neutral" or "Oppose",
  "aiSummary": "2 sentence summary of what the citizen said",
  "suggestedAction": "Which Kigali authority should act on this (City of Kigali, WASAC, REG, RURA, RDB, Ministry of Education, Rwanda Police, etc.)"
}`
    const response = await fetch('https://api.groq.com/openai/v1/chat/completions', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${GROQ_API_KEY}` },
      body: JSON.stringify({
        model: 'llama-3.3-70b-versatile',
        messages: [{ role: 'user', content: prompt }],
        temperature: 0.3
      })
    })
    const data = await response.json()
    return JSON.parse(data.choices[0].message.content.trim())
  }

  const handleSubmit = async () => {
    if (!title || !topic || !neighbourhood || !opinion) {
      toast({ title: 'Please fill all required fields', status: 'warning', duration: 3000 })
      return
    }
    setIsSubmitting(true)
    try {
      const aiResult = await analyzeWithAI(title, topic, opinion)
      const docRef = await addDoc(collection(db, 'feedbacks'), {
        title, topic, neighbourhood, opinion,
        sentiment: aiResult.sentiment,
        aiSummary: aiResult.aiSummary,
        suggestedAction: aiResult.suggestedAction,
        contactName, contactPhone, contactEmail,
        photoBase64: photoBase64 || '',
        createdAt: new Date().toISOString(),
        status: 'Pending',
        adminComment: '',
        isNew: true
      })
      setSubmittedId(docRef.id)
      setTitle(''); setTopic(''); setNeighbourhood(''); setOpinion('')
      setContactName(''); setContactPhone(''); setContactEmail(''); setPhotoBase64('')
    } catch (_err) {
      toast({ title: 'Error submitting feedback', status: 'error', duration: 3000 })
    }
    setIsSubmitting(false)
  }

  const handleTrack = () => {
    const found = feedbacks.find(f => f.id === trackingId.trim())
    setTrackResult(found || null)
    if (!found) toast({ title: 'Tracking ID not found', status: 'error', duration: 3000 })
  }

  const handleAdminLogin = async () => {
    setIsLoggingIn(true)
    try {
      await signInWithEmailAndPassword(auth, adminEmail, adminPassword)
      onAdminClose()
      toast({ title: '✅ Logged in as Admin', status: 'success', duration: 3000 })
    } catch (_err) {
      toast({ title: 'Invalid email or password', status: 'error', duration: 3000 })
    }
    setIsLoggingIn(false)
  }

  const handleStatusUpdate = async (id: string, status: string) => {
    await updateDoc(doc(db, 'feedbacks', id), { status, isNew: false })
    setSeenIds(prev => new Set([...prev, id]))
    toast({ title: `Status updated to ${status}`, status: 'success', duration: 2000 })
  }

  const handleMarkSeen = async (id: string) => {
    await updateDoc(doc(db, 'feedbacks', id), { isNew: false })
    setSeenIds(prev => new Set([...prev, id]))
  }

  const handleAdminComment = async (id: string) => {
    const comment = adminComments[id] ?? ''
    await updateDoc(doc(db, 'feedbacks', id), { adminComment: comment })
    toast({ title: 'Comment saved! Citizen will see this.', status: 'success', duration: 2000 })
  }

  const handleChat = async () => {
    if (!chatInput.trim()) return
    const userMsg: ChatMessage = { role: 'user', content: chatInput }
    setChatMessages(prev => [...prev, userMsg])
    setChatInput('')
    setIsChatting(true)
    try {
      const response = await fetch('https://api.groq.com/openai/v1/chat/completions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${GROQ_API_KEY}` },
        body: JSON.stringify({
          model: 'llama-3.3-70b-versatile',
          messages: [
            { role: 'system', content: `You are a helpful civic assistant for Kigali, Rwanda. Help citizens understand government decisions. Keep responses concise. Respond in ${language === 'RW' ? 'Kinyarwanda' : 'English'}.` },
            ...chatMessages.map(m => ({ role: m.role, content: m.content })),
            { role: 'user', content: chatInput }
          ]
        })
      })
      const data = await response.json()
      setChatMessages(prev => [...prev, { role: 'assistant', content: data.choices[0].message.content }])
    } catch (_err) {
      setChatMessages(prev => [...prev, { role: 'assistant', content: 'Sorry, could not respond. Try again.' }])
    }
    setIsChatting(false)
  }

  const handleAnalyzeTrends = async () => {
    setIsAnalyzing(true)
    const summary = feedbacks.slice(0, 20).map(f =>
      `Topic: ${f.topic}, Sentiment: ${f.sentiment}, Area: ${f.neighbourhood}, Summary: ${f.aiSummary}`
    ).join('\n')
    try {
      const response = await fetch('https://api.groq.com/openai/v1/chat/completions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${GROQ_API_KEY}` },
        body: JSON.stringify({
          model: 'llama-3.3-70b-versatile',
          messages: [{
            role: 'user',
            content: `Analyze these citizen feedbacks from Kigali and provide a 3-paragraph report on: 1) Most common concerns, 2) Overall community sentiment, 3) Priority actions for government.\n\n${summary}`
          }]
        })
      })
      const data = await response.json()
      setTrendAnalysis(data.choices[0].message.content)
    } catch (_err) {
      setTrendAnalysis('Could not analyze trends. Please try again.')
    }
    setIsAnalyzing(false)
  }

  const handleExportCSV = () => {
    const headers = ['Title', 'Topic', 'Neighbourhood', 'Sentiment', 'Status', 'AI Summary', 'Authority', 'Date', 'Name', 'Phone', 'Email']
    const rows = feedbacks.map(f => [
      f.title, f.topic, f.neighbourhood, f.sentiment, f.status,
      f.aiSummary, f.suggestedAction, new Date(f.createdAt).toLocaleDateString(),
      f.contactName, f.contactPhone, f.contactEmail
    ])
    const csv = [headers, ...rows].map(r => r.map(v => `"${v}"`).join(',')).join('\n')
    const blob = new Blob([csv], { type: 'text/csv' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url; a.download = 'civic-voice-feedbacks.csv'; a.click()
  }

  const handlePrintReport = (f: Feedback) => {
    const win = window.open('', '_blank')
    if (!win) return
    win.document.write(`
      <html><head><title>Civic Voice Report</title>
      <style>body{font-family:sans-serif;padding:20px;max-width:600px}h1{color:#2C9E9E}
      .badge{display:inline-block;padding:4px 8px;border-radius:4px;font-size:12px;font-weight:bold;margin-right:8px}
      .section{background:#f5f5f5;padding:12px;border-radius:8px;margin:12px 0}
      </style></head><body>
      <h1>🗳️ Civic Voice — Feedback Report</h1>
      <h2>${f.title}</h2>
      <div>
        <span class="badge" style="background:#e6f7f7;color:#2C9E9E">${f.topic}</span>
        <span class="badge" style="background:#f0e6ff;color:#805AD5">${f.neighbourhood}</span>
        <span class="badge" style="background:${f.sentiment === 'Support' ? '#e6ffe6' : f.sentiment === 'Oppose' ? '#ffe6e6' : '#fffde6'}">${f.sentiment}</span>
      </div>
      <p><b>Date:</b> ${new Date(f.createdAt).toLocaleString()}</p>
      <p><b>Status:</b> ${f.status}</p>
      <div class="section"><b>🤖 AI Summary:</b><br/>${f.aiSummary}</div>
      <div class="section"><b>📌 Suggested Authority:</b> ${f.suggestedAction}</div>
      <div class="section"><b>💬 Opinion:</b><br/>${f.opinion}</div>
      ${f.adminComment ? `<div class="section"><b>💬 Admin Response:</b><br/>${f.adminComment}</div>` : ''}
      <hr/><p style="color:#999;font-size:12px">Generated by Civic Voice · civic-voice-nine.vercel.app</p>
      </body></html>
    `)
    win.document.close()
    win.print()
  }

  const shareOnWhatsApp = (f: Feedback) => {
    const msg = `Civic Voice Feedback\nTitle: ${f.title}\nArea: ${f.neighbourhood}\nStatus: ${f.status}\nTracking ID: ${f.id}\nTrack at: civic-voice-nine.vercel.app`
    window.open(`https://wa.me/?text=${encodeURIComponent(msg)}`)
  }

  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text)
    toast({ title: '✅ Tracking ID copied!', status: 'success', duration: 2000 })
  }

  const getSentimentColor = (s: string) => s === 'Support' ? 'green' : s === 'Oppose' ? 'red' : 'yellow'
  const getStatusColor = (s: string) => s === 'Actioned' ? 'green' : s === 'Reviewed' ? 'blue' : 'orange'

  const totalFeedbacks = feedbacks.length
  const supportCount = feedbacks.filter(f => f.sentiment === 'Support').length
  const opposeCount = feedbacks.filter(f => f.sentiment === 'Oppose').length
  const neutralCount = feedbacks.filter(f => f.sentiment === 'Neutral').length
  const actionedCount = feedbacks.filter(f => f.status === 'Actioned').length
  const reviewedCount = feedbacks.filter(f => f.status === 'Reviewed').length
  const pendingCount = feedbacks.filter(f => f.status === 'Pending').length
  const newCount = feedbacks.filter(f => f.isNew && !seenIds.has(f.id)).length

  const neighbourhoodCounts = feedbacks.reduce((acc, f) => {
    acc[f.neighbourhood] = (acc[f.neighbourhood] || 0) + 1
    return acc
  }, {} as Record<string, number>)
  const priorityAreas = Object.entries(neighbourhoodCounts).filter(([, count]) => count >= 3)

  const sentimentData = [
    { name: 'Support', value: supportCount, color: '#48BB78' },
    { name: 'Neutral', value: neutralCount, color: '#ECC94B' },
    { name: 'Oppose', value: opposeCount, color: '#FC8181' },
  ]
  const statusData = [
    { name: 'Pending', value: pendingCount },
    { name: 'Reviewed', value: reviewedCount },
    { name: 'Actioned', value: actionedCount },
  ]
  const topicCounts = feedbacks.reduce((acc, f) => {
    acc[f.topic] = (acc[f.topic] || 0) + 1
    return acc
  }, {} as Record<string, number>)
  const topicData = Object.entries(topicCounts).map(([name, value]) => ({ name: name.split(' ')[0], value }))

  const filteredFeedbacks = feedbacks.filter(f => {
    if (filterTopic && f.topic !== filterTopic) return false
    if (filterNeighbourhood && f.neighbourhood !== filterNeighbourhood) return false
    if (filterStatus && f.status !== filterStatus) return false
    return true
  })

  // Sentiment bar per topic
  const topicSentiment = TOPICS.map(tp => {
    const topicFeedbacks = feedbacks.filter(f => f.topic === tp)
    if (topicFeedbacks.length === 0) return null
    const sup = topicFeedbacks.filter(f => f.sentiment === 'Support').length
    const opp = topicFeedbacks.filter(f => f.sentiment === 'Oppose').length
    return { topic: tp.split(' ')[0], support: sup, oppose: opp, total: topicFeedbacks.length }
  }).filter(Boolean)

  const StatusBox = ({ status }: { status: string }) => {
    const config = {
      Pending: { bg: 'orange.50', border: 'orange.300', color: 'orange.700', icon: '⏳', text: 'PENDING — Waiting for authorities to respond' },
      Reviewed: { bg: 'blue.50', border: 'blue.300', color: 'blue.700', icon: '🔍', text: 'REVIEWED — Authorities are looking into this' },
      Actioned: { bg: 'green.50', border: 'green.300', color: 'green.700', icon: '✅', text: 'ACTIONED — This issue has been addressed!' },
    }
    const c = config[status as keyof typeof config] || config.Pending
    return (
      <Box bg={c.bg} border="2px solid" borderColor={c.border} borderRadius="lg" p={4} mb={3} textAlign="center">
        <Text fontWeight="bold" color={c.color} fontSize="md">{c.icon} {c.text}</Text>
        <Progress value={status === 'Pending' ? 33 : status === 'Reviewed' ? 66 : 100}
          colorScheme={status === 'Actioned' ? 'green' : status === 'Reviewed' ? 'blue' : 'orange'}
          borderRadius="full" mt={3} size="sm" />
        <HStack justify="space-between" mt={1}>
          <Text fontSize="xs" color={status === 'Pending' ? 'orange.500' : 'gray.400'}>⏳ Submitted</Text>
          <Text fontSize="xs" color={status === 'Reviewed' ? 'blue.500' : 'gray.400'}>🔍 Reviewed</Text>
          <Text fontSize="xs" color={status === 'Actioned' ? 'green.500' : 'gray.400'}>✅ Actioned</Text>
        </HStack>
      </Box>
    )
  }

  return (
    <ChakraProvider theme={theme}>
      <Box minH="100vh" bg="gray.50">

        {/* Header */}
        <Box bg="teal.600" color="white" py={4} px={6} shadow="md">
          <Flex justify="space-between" align="center" maxW="1200px" mx="auto">
            <Box>
              <Heading size="lg">🗳️ {t.title}</Heading>
              <Text fontSize="sm" opacity={0.9}>{t.subtitle}</Text>
            </Box>
            <HStack spacing={2}>
              <Button size="sm" variant={language === 'EN' ? 'solid' : 'outline'} colorScheme="whiteAlpha" onClick={() => setLanguage('EN')}>EN</Button>
              <Button size="sm" variant={language === 'RW' ? 'solid' : 'outline'} colorScheme="whiteAlpha" onClick={() => setLanguage('RW')}>RW</Button>
              {isAdmin
                ? <Button size="sm" colorScheme="red" onClick={() => signOut(auth)}>Logout</Button>
                : <Button size="sm" colorScheme="whiteAlpha" variant="outline" onClick={onAdminOpen}>Admin</Button>
              }
            </HStack>
          </Flex>
        </Box>

        {/* Landing / About Section */}
        <Box bg="teal.700" color="white" py={10} px={6}>
          <Container maxW="1200px">
            <SimpleGrid columns={{ base: 1, md: 2 }} spacing={8} alignItems="center">
              <Box>
                <Badge colorScheme="yellow" mb={3} fontSize="sm" px={3} py={1}>🇷🇼 Built for Rwanda</Badge>
                <Heading size="xl" mb={4} lineHeight="1.3">
                  Give your voice to<br />Kigali's future
                </Heading>
                <Text fontSize="lg" opacity={0.9} mb={6}>
                  Civic Voice connects every Kigali citizen directly to government leaders.
                  Share your opinion on local decisions — AI analyzes your feedback and routes
                  it to the right authority instantly.
                </Text>
                <Button colorScheme="yellow" size="lg" onClick={() => setActiveTab(0)}>
                  🗳️ Share Your Opinion →
                </Button>
              </Box>
              <SimpleGrid columns={2} spacing={4}>
                {[
                  { icon: '🤖', title: 'AI Powered', desc: 'Claude AI analyzes every submission' },
                  { icon: '🗺️', title: 'Location Aware', desc: 'Pin your issue on Kigali map' },
                  { icon: '🔍', title: 'Track Status', desc: 'Follow your feedback live' },
                  { icon: '🔒', title: 'Privacy First', desc: 'Your contact info stays private' },
                ].map((item, i) => (
                  <Box key={i} bg="whiteAlpha.200" p={4} borderRadius="xl">
                    <Text fontSize="2xl" mb={1}>{item.icon}</Text>
                    <Text fontWeight="bold" fontSize="sm">{item.title}</Text>
                    <Text fontSize="xs" opacity={0.8}>{item.desc}</Text>
                  </Box>
                ))}
              </SimpleGrid>
            </SimpleGrid>
          </Container>
        </Box>

        <Container maxW="1200px" py={6}>

          {/* Stats */}
          <Box bg="white" p={4} borderRadius="xl" shadow="sm" mb={6}>
            <StatGroup>
              <Stat><StatLabel>Total</StatLabel><StatNumber>{totalFeedbacks}</StatNumber></Stat>
              <Stat><StatLabel>Support</StatLabel><StatNumber color="green.500">{supportCount}</StatNumber></Stat>
              <Stat><StatLabel>Neutral</StatLabel><StatNumber color="yellow.500">{neutralCount}</StatNumber></Stat>
              <Stat><StatLabel>Oppose</StatLabel><StatNumber color="red.500">{opposeCount}</StatNumber></Stat>
              <Stat><StatLabel>Actioned</StatLabel><StatNumber color="blue.500">{actionedCount}</StatNumber></Stat>
            </StatGroup>
          </Box>

          {priorityAreas.length > 0 && (
            <Alert status="error" borderRadius="xl" mb={4}>
              <AlertIcon />
              <Text fontWeight="bold">🚨 Priority Areas: {priorityAreas.map(([area, count]) => `${area} (${count})`).join(', ')}</Text>
            </Alert>
          )}

          <Tabs colorScheme="teal" variant="enclosed" index={activeTab} onChange={(i) => setActiveTab(i)}>
            <TabList>
              <Tab>📝 Submit Feedback</Tab>
              <Tab>🔍 Track Feedback</Tab>
              <Tab>💬 AI Assistant</Tab>
              {isAdmin && (
                <Tab>
                  🔐 Admin Dashboard
                  {newCount > 0 && (
                    <Badge ml={2} colorScheme="red" borderRadius="full">{newCount} NEW</Badge>
                  )}
                </Tab>
              )}
            </TabList>

            <TabPanels>

              {/* Submit Feedback */}
              <TabPanel>

                {/* Tracking ID Success Box */}
                {submittedId && (
                  <Box bg="green.50" border="2px solid" borderColor="green.400" borderRadius="xl" p={6} mb={6} textAlign="center">
                    <Text fontSize="xl" fontWeight="bold" color="green.700" mb={2}>🎉 Feedback Submitted Successfully!</Text>
                    <Text color="gray.600" mb={3}>Save your Tracking ID to check status later:</Text>
                    <Box bg="white" p={4} borderRadius="lg" border="1px solid" borderColor="green.200" mb={3}>
                      <Text fontSize="lg" fontWeight="bold" color="teal.700" fontFamily="mono" wordBreak="break-all">{submittedId}</Text>
                    </Box>
                    <HStack justify="center" spacing={3}>
                      <Button colorScheme="teal" size="sm" onClick={() => copyToClipboard(submittedId)}>
                        📋 Copy Tracking ID
                      </Button>
                      <Button colorScheme="green" size="sm" variant="outline"
                        onClick={() => window.open(`https://wa.me/?text=${encodeURIComponent(`My Civic Voice Tracking ID: ${submittedId}\nTrack at: civic-voice-nine.vercel.app`)}`)}>
                        📱 Send to WhatsApp
                      </Button>
                      <Button size="sm" variant="ghost" onClick={() => setSubmittedId('')}>Dismiss</Button>
                    </HStack>
                  </Box>
                )}

                <Box bg="white" p={6} borderRadius="xl" shadow="sm">
                  <Heading size="md" mb={4} color="teal.600">📝 {t.submitTitle}</Heading>
                  <VStack spacing={4}>
                    <Input placeholder={t.titleLabel} value={title} onChange={e => setTitle(e.target.value)} />
                    <HStack w="100%" spacing={4}>
                      <Select placeholder={t.topicLabel} value={topic} onChange={e => setTopic(e.target.value)}>
                        {TOPICS.map(tp => <option key={tp} value={tp}>{tp}</option>)}
                      </Select>
                      <Select placeholder={t.neighbourhoodLabel} value={neighbourhood} onChange={e => setNeighbourhood(e.target.value)}>
                        {NEIGHBOURHOODS.map(n => <option key={n} value={n}>{n}</option>)}
                      </Select>
                    </HStack>
                    <Box w="100%" position="relative">
                      <Textarea placeholder={t.opinionLabel} value={opinion} onChange={e => setOpinion(e.target.value)} rows={4} pb={10} />
                      <Tooltip label="Click to speak your opinion">
                        <Button size="sm" colorScheme={isListening ? 'red' : 'teal'}
                          position="absolute" bottom={2} right={2} zIndex={1} onClick={handleVoiceInput}>
                          {isListening ? '🔴 Listening...' : '🎤 Voice'}
                        </Button>
                      </Tooltip>
                    </Box>
                    <Box w="100%" bg="gray.50" p={3} borderRadius="lg" border="1px dashed" borderColor="gray.300">
                      <Text fontSize="sm" color="gray.600" mb={2}>📸 Attach a photo (optional)</Text>
                      <input type="file" accept="image/*" onChange={handlePhotoUpload} />
                      {photoBase64 && <Box mt={2}><img src={photoBase64} alt="preview" style={{ maxHeight: 150, borderRadius: 8 }} /></Box>}
                    </Box>
                    <Box w="100%" bg="blue.50" p={4} borderRadius="lg" border="1px solid" borderColor="blue.200">
                      <Text fontSize="sm" color="blue.700" mb={1}>👤 Your Contact Information</Text>
                      <Text fontSize="xs" color="blue.500" mb={3}>🔒 Private — only admin can see</Text>
                      <VStack spacing={2}>
                        <Input placeholder="Your Name" value={contactName} onChange={e => setContactName(e.target.value)} bg="white" size="sm" />
                        <HStack w="100%">
                          <Input placeholder="Phone Number" value={contactPhone} onChange={e => setContactPhone(e.target.value)} bg="white" size="sm" />
                          <Input placeholder="Email Address" value={contactEmail} onChange={e => setContactEmail(e.target.value)} bg="white" size="sm" />
                        </HStack>
                      </VStack>
                    </Box>
                    <Button colorScheme="teal" w="100%" onClick={handleSubmit} isLoading={isSubmitting} loadingText="AI is analyzing...">
                      🚀 {t.submitBtn}
                    </Button>
                  </VStack>
                </Box>

                <Box mt={6}>
                  <Heading size="md" mb={4} color="teal.600">📋 Recent Community Feedbacks</Heading>
                  <VStack spacing={4}>
                    {feedbacks.slice(0, 10).map(f => (
                      <Card key={f.id} w="100%" shadow="sm">
                        <CardBody>
                          <HStack justify="space-between" mb={2}>
                            <Text fontWeight="bold">{f.title}</Text>
                            <Badge colorScheme={getSentimentColor(f.sentiment)}>{f.sentiment}</Badge>
                          </HStack>
                          <HStack mb={3} flexWrap="wrap">
                            <Badge colorScheme="teal">{f.topic}</Badge>
                            <Badge colorScheme="purple">{f.neighbourhood}</Badge>
                            <Text fontSize="xs" color="gray.500">📅 {new Date(f.createdAt).toLocaleDateString()}</Text>
                          </HStack>
                          <StatusBox status={f.status} />
                          <Box bg="gray.50" p={3} borderRadius="md" mb={3}>
                            <Text fontSize="sm" fontWeight="semibold" color="teal.700">🤖 AI Summary</Text>
                            <Text fontSize="sm">{f.aiSummary}</Text>
                            <Text fontSize="sm" color="blue.600" mt={1}>📌 Suggested Authority: <b>{f.suggestedAction}</b></Text>
                          </Box>
                          {f.adminComment && (
                            <Box bg="yellow.50" p={3} borderRadius="md" border="1px solid" borderColor="yellow.200" mb={3}>
                              <Text fontSize="sm" fontWeight="bold" color="yellow.700">💬 Response from Authorities:</Text>
                              <Text fontSize="sm">{f.adminComment}</Text>
                            </Box>
                          )}
                          <Button size="sm" variant="outline" colorScheme="green" onClick={() => shareOnWhatsApp(f)}>
                            📱 Share on WhatsApp
                          </Button>
                        </CardBody>
                      </Card>
                    ))}
                  </VStack>
                </Box>
              </TabPanel>

              {/* Track Feedback */}
              <TabPanel>
                <Box bg="white" p={6} borderRadius="xl" shadow="sm">
                  <Heading size="md" mb={4} color="teal.600">🔍 {t.trackBtn}</Heading>
                  <HStack mb={4}>
                    <Input placeholder="Paste your Tracking ID here..." value={trackingId} onChange={e => setTrackingId(e.target.value)} />
                    <Button colorScheme="teal" onClick={handleTrack}>Track</Button>
                  </HStack>
                  {trackResult && (
                    <Box p={4} bg="gray.50" borderRadius="lg">
                      <Text fontWeight="bold" fontSize="xl" mb={2}>{trackResult.title}</Text>
                      <HStack mb={3} flexWrap="wrap">
                        <Badge colorScheme={getSentimentColor(trackResult.sentiment)}>{trackResult.sentiment}</Badge>
                        <Badge colorScheme="teal">{trackResult.topic}</Badge>
                        <Badge colorScheme="purple">{trackResult.neighbourhood}</Badge>
                        <Text fontSize="xs" color="gray.500">📅 {new Date(trackResult.createdAt).toLocaleString()}</Text>
                      </HStack>
                      <StatusBox status={trackResult.status} />
                      <Box bg="white" p={3} borderRadius="md" mb={3} shadow="sm">
                        <Text fontSize="sm" fontWeight="semibold" color="teal.700">🤖 AI Summary</Text>
                        <Text fontSize="sm">{trackResult.aiSummary}</Text>
                        <Text fontSize="sm" color="blue.600" mt={1}>📌 Authority: <b>{trackResult.suggestedAction}</b></Text>
                      </Box>
                      {trackResult.adminComment && (
                        <Box bg="yellow.50" p={3} borderRadius="md" border="1px solid" borderColor="yellow.300">
                          <Text fontSize="sm" fontWeight="bold" color="yellow.700">💬 Response from Authorities:</Text>
                          <Text fontSize="sm">{trackResult.adminComment}</Text>
                        </Box>
                      )}
                    </Box>
                  )}
                </Box>
              </TabPanel>

              {/* AI Chat */}
              <TabPanel>
                <Box bg="white" p={6} borderRadius="xl" shadow="sm">
                  <Heading size="md" mb={1} color="teal.600">💬 {t.chatTitle}</Heading>
                  <Text fontSize="sm" color="gray.500" mb={4}>
                    {language === 'RW' ? 'Baza ibibazo ku bikorwa bya leta' : 'Ask questions about government decisions in Kigali'}
                  </Text>
                  <Box h="400px" overflowY="auto" bg="gray.50" p={4} borderRadius="lg" mb={4}>
                    <VStack spacing={3} align="stretch">
                      {chatMessages.map((msg, i) => (
                        <Box key={i}
                          alignSelf={msg.role === 'user' ? 'flex-end' : 'flex-start'}
                          bg={msg.role === 'user' ? 'teal.500' : 'white'}
                          color={msg.role === 'user' ? 'white' : 'gray.800'}
                          p={3} borderRadius="lg" maxW="80%" shadow="sm">
                          <Text fontSize="sm">{msg.content}</Text>
                        </Box>
                      ))}
                      {isChatting && <Spinner color="teal.500" />}
                    </VStack>
                  </Box>
                  <HStack>
                    <Input placeholder={language === 'RW' ? 'Baza ikibazo...' : 'Ask about government decisions...'}
                      value={chatInput} onChange={e => setChatInput(e.target.value)}
                      onKeyPress={e => e.key === 'Enter' && handleChat()} />
                    <Button colorScheme="teal" onClick={handleChat} isLoading={isChatting}>Send</Button>
                  </HStack>
                </Box>
              </TabPanel>

              {/* Admin Dashboard */}
              {isAdmin && (
                <TabPanel>
                  <Box bg="white" p={6} borderRadius="xl" shadow="sm" mb={4}>
                    <Flex justify="space-between" align="center" mb={4} flexWrap="wrap" gap={2}>
                      <Heading size="md" color="teal.600">🔐 Admin Dashboard</Heading>
                      <HStack flexWrap="wrap" gap={2}>
                        <Button colorScheme="teal" size="sm" variant="outline" onClick={() => setShowMap(!showMap)}>
                          {showMap ? '🗺️ Hide Map' : '🗺️ Show Map'}
                        </Button>
                        <Button colorScheme="purple" size="sm" onClick={handleAnalyzeTrends} isLoading={isAnalyzing}>
                          🤖 Analyze Trends
                        </Button>
                        <Button colorScheme="green" size="sm" onClick={handleExportCSV}>
                          📥 Export CSV
                        </Button>
                      </HStack>
                    </Flex>

                    {priorityAreas.length > 0 && (
                      <Alert status="error" borderRadius="lg" mb={4}>
                        <AlertIcon />
                        <Text fontWeight="bold">🚨 High Priority: {priorityAreas.map(([a, c]) => `${a} (${c})`).join(', ')}</Text>
                      </Alert>
                    )}

                    {/* Map */}
                    {showMap && (
                      <Box mb={6}>
                        <Text fontWeight="bold" color="teal.700" mb={1}>🗺️ Feedback Map — Kigali</Text>
                        <Text fontSize="xs" color="gray.500" mb={2}>🔴 Oppose &nbsp;🟢 Support &nbsp;🟠 Neutral — Click pins for details</Text>
                        <Box id="admin-map" h="450px" borderRadius="xl" border="2px solid" borderColor="teal.200" shadow="md" />
                      </Box>
                    )}

                    {/* Charts */}
                    <Box mb={6}>
                      <Text fontWeight="bold" color="teal.700" mb={3}>📊 Analytics</Text>
                      <HStack spacing={4} flexWrap="wrap" align="flex-start">
                        <Box flex={1} minW="200px" bg="gray.50" p={4} borderRadius="xl">
                          <Text fontSize="sm" fontWeight="bold" mb={2} textAlign="center">Sentiment Breakdown</Text>
                          <ResponsiveContainer width="100%" height={200}>
                            <PieChart>
                              <Pie data={sentimentData} dataKey="value" cx="50%" cy="50%" outerRadius={70}>
                                {sentimentData.map((entry, index) => (
                                  <Cell key={index} fill={entry.color} />
                                ))}
                              </Pie>
                              <RechartsTooltip />
                              <Legend />
                            </PieChart>
                          </ResponsiveContainer>
                        </Box>
                        <Box flex={1} minW="200px" bg="gray.50" p={4} borderRadius="xl">
                          <Text fontSize="sm" fontWeight="bold" mb={2} textAlign="center">Status Overview</Text>
                          <ResponsiveContainer width="100%" height={200}>
                            <BarChart data={statusData}>
                              <XAxis dataKey="name" />
                              <YAxis />
                              <RechartsTooltip />
                              <Bar dataKey="value" fill="#2C9E9E" />
                            </BarChart>
                          </ResponsiveContainer>
                        </Box>
                        {topicData.length > 0 && (
                          <Box flex={2} minW="300px" bg="gray.50" p={4} borderRadius="xl">
                            <Text fontSize="sm" fontWeight="bold" mb={2} textAlign="center">Topics Distribution</Text>
                            <ResponsiveContainer width="100%" height={200}>
                              <BarChart data={topicData}>
                                <XAxis dataKey="name" />
                                <YAxis />
                                <RechartsTooltip />
                                <Bar dataKey="value" fill="#805AD5" />
                              </BarChart>
                            </ResponsiveContainer>
                          </Box>
                        )}
                      </HStack>
                    </Box>

                    {/* Sentiment per Topic */}
                    {topicSentiment.length > 0 && (
                      <Box mb={6} bg="gray.50" p={4} borderRadius="xl">
                        <Text fontWeight="bold" color="teal.700" mb={3}>📊 Sentiment per Topic</Text>
                        <VStack spacing={2}>
                          {topicSentiment.map((ts, i) => ts && (
                            <Box key={i} w="100%">
                              <HStack justify="space-between" mb={1}>
                                <Text fontSize="sm" fontWeight="medium">{ts.topic}</Text>
                                <Text fontSize="xs" color="gray.500">{ts.total} feedbacks</Text>
                              </HStack>
                              <HStack spacing={0} borderRadius="full" overflow="hidden" h="12px">
                                {ts.support > 0 && <Box bg="green.400" flex={ts.support} />}
                                {ts.total - ts.support - ts.oppose > 0 && <Box bg="yellow.300" flex={ts.total - ts.support - ts.oppose} />}
                                {ts.oppose > 0 && <Box bg="red.400" flex={ts.oppose} />}
                              </HStack>
                            </Box>
                          ))}
                        </VStack>
                        <HStack mt={2} spacing={4} fontSize="xs" color="gray.500">
                          <HStack><Box w={3} h={3} bg="green.400" borderRadius="sm" /><Text>Support</Text></HStack>
                          <HStack><Box w={3} h={3} bg="yellow.300" borderRadius="sm" /><Text>Neutral</Text></HStack>
                          <HStack><Box w={3} h={3} bg="red.400" borderRadius="sm" /><Text>Oppose</Text></HStack>
                        </HStack>
                      </Box>
                    )}

                    {trendAnalysis && (
                      <Box bg="purple.50" p={4} borderRadius="lg" mb={4}>
                        <Text fontWeight="bold" color="purple.700" mb={2}>🤖 AI Trend Analysis</Text>
                        <Text fontSize="sm" whiteSpace="pre-wrap">{trendAnalysis}</Text>
                      </Box>
                    )}

                    {/* Filters */}
                    <Box mb={4} p={4} bg="gray.50" borderRadius="xl">
                      <Text fontWeight="bold" mb={2} color="teal.700">🔍 Filter Reports</Text>
                      <HStack flexWrap="wrap" gap={2}>
                        <Select placeholder="All Topics" size="sm" value={filterTopic} onChange={e => setFilterTopic(e.target.value)} maxW="200px">
                          {TOPICS.map(tp => <option key={tp} value={tp}>{tp}</option>)}
                        </Select>
                        <Select placeholder="All Areas" size="sm" value={filterNeighbourhood} onChange={e => setFilterNeighbourhood(e.target.value)} maxW="200px">
                          {NEIGHBOURHOODS.map(n => <option key={n} value={n}>{n}</option>)}
                        </Select>
                        <Select placeholder="All Status" size="sm" value={filterStatus} onChange={e => setFilterStatus(e.target.value)} maxW="150px">
                          <option value="Pending">Pending</option>
                          <option value="Reviewed">Reviewed</option>
                          <option value="Actioned">Actioned</option>
                        </Select>
                        <Button size="sm" variant="outline" onClick={() => { setFilterTopic(''); setFilterNeighbourhood(''); setFilterStatus('') }}>
                          Clear
                        </Button>
                      </HStack>
                    </Box>

                    {/* Feedback Cards */}
                    <VStack spacing={4}>
                      {filteredFeedbacks.map(f => (
                        <Card key={f.id} w="100%" shadow="sm" border={f.isNew && !seenIds.has(f.id) ? '2px solid' : 'none'} borderColor="red.300">
                          <CardBody>
                            <HStack justify="space-between" mb={2}>
                              <HStack>
                                <Text fontWeight="bold">{f.title}</Text>
                                {f.isNew && !seenIds.has(f.id) && (
                                  <Badge colorScheme="red" borderRadius="full" onClick={() => handleMarkSeen(f.id)} cursor="pointer">
                                    NEW ✕
                                  </Badge>
                                )}
                              </HStack>
                              <HStack>
                                <Badge colorScheme={getSentimentColor(f.sentiment)}>{f.sentiment}</Badge>
                                <Badge colorScheme={getStatusColor(f.status)}>{f.status}</Badge>
                              </HStack>
                            </HStack>
                            <HStack mb={3} flexWrap="wrap">
                              <Badge colorScheme="teal">{f.topic}</Badge>
                              <Badge colorScheme="purple">{f.neighbourhood}</Badge>
                              <Text fontSize="xs" color="gray.500">📅 {new Date(f.createdAt).toLocaleString()}</Text>
                            </HStack>

                            {f.photoBase64 && (
                              <Box mb={3}>
                                <img src={f.photoBase64} alt="report"
                                  style={{ maxHeight: 200, borderRadius: 8, width: '100%', objectFit: 'cover' }} />
                              </Box>
                            )}

                            <Box bg="blue.50" p={3} borderRadius="md" mb={3}>
                              <Text fontSize="sm" fontWeight="bold" color="blue.700">👤 Reporter Contact (Private)</Text>
                              <Text fontSize="sm">Name: {f.contactName || 'Not provided'}</Text>
                              <Text fontSize="sm">Phone: {f.contactPhone || 'Not provided'}</Text>
                              <Text fontSize="sm">Email: {f.contactEmail || 'Not provided'}</Text>
                            </Box>

                            <Box bg="gray.50" p={3} borderRadius="md" mb={3}>
                              <Text fontSize="sm" fontWeight="semibold" color="teal.700">🤖 AI Summary</Text>
                              <Text fontSize="sm">{f.aiSummary}</Text>
                              <Text fontSize="sm" color="blue.600" mt={1}>📌 Authority: <b>{f.suggestedAction}</b></Text>
                            </Box>

                            <Box mb={3}>
                              <Text fontSize="sm" fontWeight="bold" mb={1} color="yellow.700">💬 Admin Comment (citizen will see this)</Text>
                              <HStack>
                                <Input size="sm" placeholder="Write a response..."
                                  value={adminComments[f.id] ?? f.adminComment ?? ''}
                                  onChange={e => setAdminComments(prev => ({ ...prev, [f.id]: e.target.value }))} />
                                <Button size="sm" colorScheme="yellow" onClick={() => handleAdminComment(f.id)}>Save</Button>
                              </HStack>
                            </Box>

                            <HStack flexWrap="wrap" gap={2}>
                              <Button size="sm" colorScheme="blue"
                                onClick={() => handleStatusUpdate(f.id, 'Reviewed')}
                                isDisabled={f.status === 'Reviewed' || f.status === 'Actioned'}>
                                Mark Reviewed
                              </Button>
                              <Button size="sm" colorScheme="green"
                                onClick={() => handleStatusUpdate(f.id, 'Actioned')}
                                isDisabled={f.status === 'Actioned'}>
                                Mark Actioned
                              </Button>
                              <Button size="sm" variant="outline" colorScheme="green" onClick={() => shareOnWhatsApp(f)}>
                                📱 WhatsApp
                              </Button>
                              <Button size="sm" variant="outline" colorScheme="gray" onClick={() => handlePrintReport(f)}>
                                🖨️ Print Report
                              </Button>
                            </HStack>
                          </CardBody>
                        </Card>
                      ))}
                    </VStack>
                  </Box>
                </TabPanel>
              )}

            </TabPanels>
          </Tabs>
        </Container>

        {/* Footer */}
        <Box bg="teal.700" color="white" py={6} px={6} mt={10}>
          <Container maxW="1200px">
            <Flex justify="space-between" align="center" flexWrap="wrap" gap={4}>
              <Box>
                <Text fontWeight="bold" fontSize="lg">🗳️ Civic Voice</Text>
                <Text fontSize="sm" opacity={0.8}>Built for Rwanda · CBC Hackathon @ UR-CST 2026</Text>
              </Box>
              <Text fontSize="sm" opacity={0.7}>Powered by AI · Making governance accessible to all Rwandans</Text>
            </Flex>
          </Container>
        </Box>

        {/* Admin Login Modal */}
        <Modal isOpen={isAdminOpen} onClose={onAdminClose}>
          <ModalOverlay />
          <ModalContent>
            <ModalHeader>Admin Login</ModalHeader>
            <ModalCloseButton />
            <ModalBody pb={6}>
              <VStack spacing={4}>
                <Input placeholder="Email" value={adminEmail} onChange={e => setAdminEmail(e.target.value)} />
                <Input placeholder="Password" type="password" value={adminPassword} onChange={e => setAdminPassword(e.target.value)} />
                <Button colorScheme="teal" w="100%" onClick={handleAdminLogin} isLoading={isLoggingIn}>Login</Button>
              </VStack>
            </ModalBody>
          </ModalContent>
        </Modal>

      </Box>
    </ChakraProvider>
  )
}