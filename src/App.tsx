import React, { useState, useEffect, useRef } from "react";
import { Upload, Search, Network, MessageSquare, FileText, Send, Loader2, ChevronRight, ChevronLeft, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { ScrollArea, ScrollBar } from "@/components/ui/scroll-area";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Separator } from "@/components/ui/separator";
import { Badge } from "@/components/ui/badge";
import { Toaster } from "@/components/ui/sonner";
import { toast } from "sonner";
import { 
  askGemini, 
  extractConcepts, 
  resolveConcepts, 
  compilePage, 
  inferEdges,
  generateMissions, 
  generateFlashcards 
} from "./lib/gemini";
import ForceGraph2D from "react-force-graph-2d";
import ReactMarkdown from "react-markdown";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { CheckCircle2, Brain, Target, Zap, Layout, Terminal, ExternalLink, Library, Play, Volume2, VolumeX, Activity, Layers, Plus, Trash2, GraduationCap, Image as ImageIcon, GitMerge, BookOpen, PenTool, Headphones, BatteryLow, PauseCircle, Briefcase, PanelRightOpen, PanelRightClose } from "lucide-react";

import { extractTextFromPDF } from "./lib/pdf";
import { Mermaid } from "./components/Mermaid";
import { Document, Node, WikiPage, ChangelogEntry, Link, TYPE_COLORS, RELATION_COLORS, GraphData, Mission, Flashcard } from "./types";

export default function App() {
  const [library, setLibrary] = useState<Document[]>([]);
  const [activeDocId, setActiveDocId] = useState<string | null>(null);
  const [file, setFile] = useState<File | null>(null);
  const [text, setText] = useState<string>("");
  const [chunks, setChunks] = useState<string[]>([]);
  const [appState, setAppState] = useState<"upload" | "daily_drop" | "landing" | "workspace" | "reading" | "weekend_deep_dive" | "full_reader">("upload");
  const [energyLevel, setEnergyLevel] = useState<"wired" | "okay" | "wiped" | null>(null);
  const [isAutoNarrating, setIsAutoNarrating] = useState(false);
  const [activeDeepDive, setActiveDeepDive] = useState<{ term: string, content: string, loading: boolean } | null>(null);
  const [activeReward, setActiveReward] = useState<{ title: string, content: string, loading: boolean } | null>(null);
  const [bookOutline, setBookOutline] = useState<any>(null);
  const [bookChapters, setBookChapters] = useState<Record<number, { loading: boolean, text: string }>>({});
  const [isGeneratingBook, setIsGeneratingBook] = useState(false);
  const [readingMode, setReadingMode] = useState<"document" | "book">("document");
  const [bookStyle, setBookStyle] = useState<string>("Malcolm Gladwell");
  const [loading, setLoading] = useState(false);
  const [graphData, setGraphData] = useState<GraphData>({ nodes: [], links: [] });
  const [messages, setMessages] = useState<{ role: "user" | "ai"; content: string }[]>([]);
  const [simulationMessages, setSimulationMessages] = useState<{ role: "user" | "ai"; content: string }[]>([]);
  const [input, setInput] = useState("");
  const [simInput, setSimInput] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [activeTab, setActiveTab] = useState("chat");
  const [graphDimensions, setGraphDimensions] = useState({ width: 450, height: 800 });
  const [isSidebarOpen, setIsSidebarOpen] = useState(true);
  const [isRightPanelOpen, setIsRightPanelOpen] = useState(true);
  const [highlightedNodes, setHighlightedNodes] = useState(new Set<string>());
  const [highlightedLinks, setHighlightedLinks] = useState(new Set<any>());
  const [cascadeDepth, setCascadeDepth] = useState(2);
  const [hoverNode, setHoverNode] = useState<string | null>(null);
  
  // Learning Engine State
  const [missions, setMissions] = useState<Mission[]>([]);
  const [flashcards, setFlashcards] = useState<Flashcard[]>([]);
  const [completedMissions, setCompletedMissions] = useState<Set<string>>(new Set());
  const [vibe, setVibe] = useState<"standard" | "bloomberg">("standard");
  const [reviewIndex, setReviewIndex] = useState(0);
  const [isAnswerVisible, setIsAnswerVisible] = useState(false);
  const [wikiPages, setWikiPages] = useState<WikiPage[]>([]);
  const [changelog, setChangelog] = useState<ChangelogEntry[]>([]);
  const [activeWikiId, setActiveWikiId] = useState<string | null>(null);
  const [colorMode, setColorMode] = useState<'type' | 'maturity'>('maturity');
  const [cascadeTree, setCascadeTree] = useState<any | null>(null);
  const [tutorState, setTutorState] = useState<Record<number, { loading: boolean, text: string }>>({});
  const [illustrationState, setIllustrationState] = useState<Record<number, { loading: boolean, url: string }>>({});
  const [mindmapState, setMindmapState] = useState<Record<number, { loading: boolean, code: string }>>({});
  const [narrativeState, setNarrativeState] = useState<Record<number, { loading: boolean, text: string, style: string }>>({});
  const [myTakes, setMyTakes] = useState<Record<number, string>>({});
  const [isStoryMode, setIsStoryMode] = useState(true);
  const [isPlayingAudio, setIsPlayingAudio] = useState(false);
  const [showExhaustionProtocol, setShowExhaustionProtocol] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const NARRATIVE_STYLES = ["Tim Harford", "Michael Lewis", "Morgan Housel", "Malcolm Gladwell", "Matt Levine", "The Indicator"];

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  useEffect(() => {
    if (activeTab === "chat") {
      scrollToBottom();
    }
  }, [messages, activeTab, loading]);

  const handleSaveToWiki = (title: string, content: string) => {
    const id = title.toLowerCase().replace(/\s+/g, '-').replace(/[^a-z0-9-]/g, '');
    const newPage: WikiPage = {
      id,
      title,
      content,
      maturity: 'seedling',
      confidence: 'certain',
      lastCompiled: new Date().toISOString()
    };
    
    setWikiPages(prev => {
      const exists = prev.find(p => p.id === id);
      if (exists) {
        return prev.map(p => p.id === id ? newPage : p);
      }
      return [...prev, newPage];
    });
    
    toast.success(`Saved to Wiki: ${title}`);
  };

  const handleAskTutor = async (chunkIndex: number, chunkText: string) => {
    setTutorState(prev => ({ ...prev, [chunkIndex]: { loading: true, text: "" } }));
    try {
      const { askTutor } = await import('./lib/gemini');
      const response = await askTutor(chunkText);
      setTutorState(prev => ({ ...prev, [chunkIndex]: { loading: false, text: response } }));
      
      handleSaveToWiki(`Tutor Explanation ${chunkIndex + 1}`, response);

      if (activeDocId) {
        setLibrary(prev => prev.map(d => d.id === activeDocId ? {
          ...d,
          tutorExplanations: { ...(d.tutorExplanations || {}), [chunkIndex]: { text: response } }
        } : d));
      }
    } catch (error) {
      setTutorState(prev => ({ ...prev, [chunkIndex]: { loading: false, text: "I'm sorry, I couldn't explain this part right now. Please try again." } }));
    }
  };

  const handleIllustrate = async (chunkIndex: number, chunkText: string) => {
    setIllustrationState(prev => ({ ...prev, [chunkIndex]: { loading: true, url: "" } }));
    try {
      const { generateImagePrompt } = await import('./lib/gemini');
      const prompt = await generateImagePrompt(chunkText);
      const url = `https://image.pollinations.ai/prompt/${encodeURIComponent(prompt)}?width=800&height=400&nologo=true`;
      setIllustrationState(prev => ({ ...prev, [chunkIndex]: { loading: false, url } }));
      
      handleSaveToWiki(`Illustration ${chunkIndex + 1}`, `![Illustration](${url})\n\nPrompt: ${prompt}`);

      if (activeDocId) {
        setLibrary(prev => prev.map(d => d.id === activeDocId ? {
          ...d,
          illustrations: { ...(d.illustrations || {}), [chunkIndex]: { url } }
        } : d));
      }
    } catch (error) {
      setIllustrationState(prev => ({ ...prev, [chunkIndex]: { loading: false, url: "" } }));
      toast.error("Failed to generate illustration");
    }
  };

  const handleConnectDots = async (chunkIndex: number, chunkText: string) => {
    setMindmapState(prev => ({ ...prev, [chunkIndex]: { loading: true, code: "" } }));
    try {
      const { generateMermaidDiagram } = await import('./lib/gemini');
      const code = await generateMermaidDiagram(chunkText);
      setMindmapState(prev => ({ ...prev, [chunkIndex]: { loading: false, code } }));
      
      handleSaveToWiki(`Mind Map ${chunkIndex + 1}`, `\`\`\`mermaid\n${code}\n\`\`\``);

      if (activeDocId) {
        setLibrary(prev => prev.map(d => d.id === activeDocId ? {
          ...d,
          mindmaps: { ...(d.mindmaps || {}), [chunkIndex]: { code } }
        } : d));
      }
    } catch (error) {
      setMindmapState(prev => ({ ...prev, [chunkIndex]: { loading: false, code: "" } }));
      toast.error("Failed to generate mind map");
    }
  };

  const handleRewriteAsStory = async (chunkIndex: number, chunkText: string) => {
    setNarrativeState(prev => ({ ...prev, [chunkIndex]: { loading: true, text: "", style: "Analyzing..." } }));
    try {
      const { generateNarrative, pickAuthorForChunk } = await import('./lib/gemini');
      const style = await pickAuthorForChunk(chunkText);
      setNarrativeState(prev => ({ ...prev, [chunkIndex]: { loading: true, text: "", style } }));
      const response = await generateNarrative(chunkText, style);
      setNarrativeState(prev => ({ ...prev, [chunkIndex]: { loading: false, text: response, style } }));
      
      handleSaveToWiki(`Story ${chunkIndex + 1} (${style})`, response);

      if (activeDocId) {
        setLibrary(prev => prev.map(d => d.id === activeDocId ? {
          ...d,
          narratives: { ...(d.narratives || {}), [chunkIndex]: { text: response, style } }
        } : d));
      }
    } catch (error) {
      setNarrativeState(prev => ({ ...prev, [chunkIndex]: { loading: false, text: "Failed to generate story.", style: "Error" } }));
      toast.error(`Failed to generate narrative: ${error instanceof Error ? error.message : String(error)}`);
    }
  };

  const handleAutoNarrateAll = async () => {
    setIsAutoNarrating(true);
    toast.info("EduAtom: Auto-narrating entire document in background...");
    
    for (let i = 0; i < chunks.length; i++) {
      if (!narrativeState[i] || narrativeState[i].loading === false && narrativeState[i].text === "Failed to generate story.") {
        await handleRewriteAsStory(i, chunks[i]);
      }
    }
    
    setIsAutoNarrating(false);
    toast.success("EduAtom: Document fully narrated!");
  };

  const handleGenerateBook = async () => {
    setIsGeneratingBook(true);
    toast.info(`EduAtom: Architecting the document into a single narrative in the style of ${bookStyle}...`);
    
    try {
      const { generateBookOutline, generateBookChapter } = await import('./lib/gemini');
      const outline = await generateBookOutline(text, bookStyle);
      setBookOutline(outline);
      
      toast.success("EduAtom: Outline created! Writing chapters...");
      
      const newChapters: Record<number, { loading: boolean, text: string }> = {};
      for (let i = 0; i < outline.chapters.length; i++) {
        newChapters[i] = { loading: true, text: "" };
      }
      setBookChapters(newChapters);

      let previousEnding = "";
      for (let i = 0; i < outline.chapters.length; i++) {
        const chapterText = await generateBookChapter(outline.chapters[i], text, previousEnding, bookStyle);
        setBookChapters(prev => ({ ...prev, [i]: { loading: false, text: chapterText } }));
        const paragraphs = chapterText.split('\n').filter((p: string) => p.trim().length > 0);
        previousEnding = paragraphs[paragraphs.length - 1] || "";
      }
      
      toast.success("EduAtom: The Book is ready.");
    } catch (error) {
      toast.error(`Failed to generate the book: ${error instanceof Error ? error.message : String(error)}`);
    } finally {
      setIsGeneratingBook(false);
    }
  };

  const handleDeepDive = async (term: string) => {
    setActiveDeepDive({ term, content: "", loading: true });
    try {
      const { askGemini } = await import('./lib/gemini');
      const prompt = `Write a short, fascinating 100-word micro-essay explaining the concept of "${term}". Make it sound like a fascinating trivia fact or a mini-story. Do not use bullet points.`;
      const response = await askGemini(prompt, text);
      setActiveDeepDive({ term, content: response, loading: false });
    } catch (error) {
      setActiveDeepDive({ term, content: "Failed to load deep dive.", loading: false });
    }
  };

  const handleCompleteMission = async (mission: Mission) => {
    const newCompleted = new Set(completedMissions);
    if (newCompleted.has(mission.id)) {
      newCompleted.delete(mission.id);
      setCompletedMissions(newCompleted);
      return;
    }
    
    newCompleted.add(mission.id);
    setCompletedMissions(newCompleted);
    toast.success("Mission accomplished! Unlocking reward...");
    
    setActiveReward({ title: mission.title, content: "", loading: true });
    try {
      const { askGemini } = await import('./lib/gemini');
      const prompt = `The user just completed a learning mission titled "${mission.title}". 
      Write a short, fascinating 150-word story about a real-world historical event or a surprising fact related to this topic that is NOT typically found in a standard syllabus. 
      Make it feel like a secret reward for their hard work.`;
      const response = await askGemini(prompt, text);
      setActiveReward({ title: mission.title, content: response, loading: false });
    } catch (error) {
      setActiveReward({ title: mission.title, content: "Failed to load reward.", loading: false });
    }
  };

  const CascadeNode = ({ node, depth = 0 }: { node: any; depth?: number }) => (
    <div className={`pl-${depth * 4} border-l border-white/10 mt-2`}>
      <div className="flex items-start gap-2 group">
        <div className="mt-1.5 w-2 h-2 rounded-full bg-blue-500 shrink-0" />
        <div className="flex-1">
          <div className="flex items-center gap-2 mb-1">
            <span className="text-[10px] font-bold text-white/40 uppercase tracking-widest">
              {node.edgeType ? `${node.edgeType} (${node.direction})` : 'Root'}
            </span>
            {node.order && (
              <Badge variant="outline" className="text-[8px] h-4 px-1 border-white/10 text-white/40">
                Order {node.order}
              </Badge>
            )}
          </div>
          <p className="text-xs font-medium text-white/90 leading-relaxed group-hover:text-blue-400 transition-colors">
            {node.label}
          </p>
          {node.reasoning && (
            <p className="text-[9px] text-white/30 italic mt-1 leading-snug">
              {node.reasoning}
            </p>
          )}
        </div>
      </div>
      {node.children?.map((child: any, i: number) => (
        <CascadeNode key={i} node={child} depth={depth + 1} />
      ))}
    </div>
  );
  const [selectionInfo, setSelectionInfo] = useState<{ text: string; x: number; y: number } | null>(null);
  const [isSpeaking, setIsSpeaking] = useState(false);
  
  const sanitizedGraphData = React.useMemo(() => ({
    nodes: graphData.nodes.map(n => ({ ...n })),
    links: graphData.links.map(l => ({
      ...l,
      source: typeof l.source === 'object' ? (l.source.id || l.source) : l.source,
      target: typeof l.target === 'object' ? (l.target.id || l.target) : l.target
    }))
  }), [graphData]);

  const graphRef = useRef<any>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    // Load library from localStorage
    const savedLibrary = localStorage.getItem("graphmind_library");
    if (savedLibrary) {
      try {
        const parsed = JSON.parse(savedLibrary);
        setLibrary(parsed);
        if (parsed.length > 0) {
          setActiveDocId(parsed[0].id);
          updateGlobalGraph(parsed);
        }
      } catch (e) {
        console.error("Failed to parse library from localStorage", e);
      }
    }
    
    const savedCards = localStorage.getItem("graphmind_flashcards");
    if (savedCards) {
      try {
        const cards = JSON.parse(savedCards);
        setFlashcards(cards);
      } catch (e) {
        console.error("Failed to parse flashcards from localStorage", e);
      }
    }
  }, []);

  useEffect(() => {
    if (activeDocId) {
      const doc = library.find(d => d.id === activeDocId);
      if (doc) {
        setText(doc.text);
        setChunks(doc.chunks);
      }
    }
  }, [activeDocId, library]);

  useEffect(() => {
    if (library.length > 0) {
      localStorage.setItem("graphmind_library", JSON.stringify(library));
    }
  }, [library]);

  useEffect(() => {
    const updateDimensions = () => {
      if (containerRef.current) {
        setGraphDimensions({
          width: containerRef.current.clientWidth,
          height: containerRef.current.clientHeight
        });
      }
    };

    updateDimensions();
    window.addEventListener('resize', updateDimensions);
    
    // Also update when sidebar toggles or tab changes
    const observer = new ResizeObserver(updateDimensions);
    if (containerRef.current) observer.observe(containerRef.current);

    return () => {
      window.removeEventListener('resize', updateDimensions);
      observer.disconnect();
    };
  }, [activeTab, isSidebarOpen]);

  useEffect(() => {
    if (flashcards.length > 0) {
      localStorage.setItem("graphmind_flashcards", JSON.stringify(flashcards));
    }
  }, [flashcards]);

  useEffect(() => {
    if (activeTab === 'graph') {
      if (graphDimensions.width < 100 || graphDimensions.height < 100) {
        // Force a resize check
        const timer = setTimeout(() => {
          if (containerRef.current) {
            setGraphDimensions({
              width: containerRef.current.clientWidth,
              height: containerRef.current.clientHeight
            });
          }
        }, 100);
        return () => clearTimeout(timer);
      }
    }
  }, [activeTab]);

  const loadSampleData = () => {
    const sampleNodes: Node[] = [
      { id: 'n1', label: 'Monetary Policy Tightening', type: 'policy', maturity: 'evergreen', confidence: 'certain', color: TYPE_COLORS['policy'] },
      { id: 'n2', label: 'Consumer Spending Decrease', type: 'concept', maturity: 'budding', confidence: 'highly-likely', color: TYPE_COLORS['concept'] },
      { id: 'n3', label: 'Inflation Stabilization', type: 'metric', maturity: 'seedling', confidence: 'likely', color: TYPE_COLORS['metric'] }
    ];
    const sampleLinks: Link[] = [
      { source: 'n1', target: 'n2', type: 'causes', direction: '+', order: 1, confidence: 'certain', reasoning: 'Higher rates discourage borrowing.' },
      { source: 'n2', target: 'n3', type: 'enables', direction: '+', order: 2, confidence: 'highly-likely', reasoning: 'Lower demand reduces price pressure.' }
    ];
    setGraphData({ nodes: sampleNodes, links: sampleLinks });
    toast.success("Loaded sample causal graph");
  };

  const updateGlobalGraph = (docs: Document[]) => {
    const allNodes: Node[] = [];
    const allLinks: Link[] = [];
    const nodeIds = new Set();

    docs.forEach(doc => {
      doc.graph.nodes.forEach(node => {
        if (!nodeIds.has(node.id)) {
          allNodes.push(node);
          nodeIds.add(node.id);
        }
      });
      allLinks.push(...doc.graph.links);
    });

    setGraphData({ nodes: allNodes, links: allLinks });
  };

  useEffect(() => {
    if (graphData.nodes.length > 0 && activeTab === 'graph') {
      setTimeout(() => {
        graphRef.current?.zoomToFit(400, 50);
      }, 500);
    }
  }, [graphData, activeTab]);

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const uploadedFile = e.target.files?.[0];
    if (!uploadedFile) return;

    if (uploadedFile.size > 100 * 1024 * 1024) {
      toast.error("File is too large. Maximum size is 100MB.");
      return;
    }

    setLoading(true);
    
    const isMobile = /iPhone|iPad|iPod|Android/i.test(navigator.userAgent);
    if (isMobile && uploadedFile.size > 20 * 1024 * 1024) {
      toast.warning("Large file detected on mobile. We'll extract text locally to keep things fast.");
    }

    toast.info("EduAtom: Initializing high-speed processing...");

    try {
      let text = "";
      const isPDF = uploadedFile.type === "application/pdf" || uploadedFile.name.toLowerCase().endsWith(".pdf");

      if (isPDF) {
        toast.info("EduAtom: Extracting text locally...");
        try {
          text = await extractTextFromPDF(uploadedFile);
          toast.success("EduAtom: Local extraction successful!");
        } catch (pdfError) {
          console.error("Client-side PDF extraction failed:", pdfError);
          if (uploadedFile.size > 20 * 1024 * 1024) {
            toast.error("EduAtom: Local extraction failed. This large file may crash the server fallback.");
          } else {
            toast.info("EduAtom: Local extraction failed, falling back to server...");
          }
        }
      }

      const formData = new FormData();
      if (text) {
        const textFile = new File([text], uploadedFile.name.replace(".pdf", ".txt"), { type: "text/plain" });
        formData.append("file", textFile);
      } else {
        formData.append("file", uploadedFile);
      }

      const response = await fetch("/api/upload", {
        method: "POST",
        body: formData,
      });
      
      if (!response.ok) {
        const errData = await response.json().catch(() => ({}));
        throw new Error(errData.error || "Upload failed");
      }

      const data = await response.json();
      
      // CREATE SKELETON DOCUMENT IMMEDIATELY
      const skeletonDoc: Document = {
        id: data.docId || uploadedFile.name,
        name: uploadedFile.name,
        text: data.text,
        chunks: data.chunks,
        graph: { nodes: [], links: [] },
        missions: [],
        flashcards: [],
        processing: true,
        narratives: {},
        illustrations: {},
        mindmaps: {},
        tutorExplanations: {}
      };

      // ADD TO LIBRARY AND SWITCH IMMEDIATELY
      setLibrary(prev => [...prev, skeletonDoc]);
      setActiveDocId(skeletonDoc.id);
      setText(skeletonDoc.text);
      setChunks(skeletonDoc.chunks);
      setLoading(false); // Stop main loading spinner
      setAppState("daily_drop");
      
      toast.success("EduAtom: Document indexed! AI insights are compiling in background...");
      toast.info(`Full document loaded: ${data.text.length.toLocaleString()} characters.`);

      // BACKGROUND PROCESSING
      processAIInsights(skeletonDoc, data);

    } catch (error: any) {
      console.error("Upload error:", error);
      toast.error(error.message || "Failed to upload file");
      setLoading(false);
    }
  };

  const processAIInsights = async (doc: Document, data: any) => {
    try {
      const meta = { id: data.docId, date: new Date().toISOString() };
      
      // Pass 1: Concept Extraction
      const allExtracted = [];
      const concurrencyLimit = 5;
      for (let i = 0; i < data.chunks.length; i += concurrencyLimit) {
        const chunkBatch = data.chunks.slice(i, i + concurrencyLimit);
        const conceptResults = await Promise.all(
          chunkBatch.map((c: string) => extractConcepts(c, meta))
        );
        allExtracted.push(...conceptResults.flatMap(r => r.concepts));
      }

      if (allExtracted.length === 0) {
        toast.info("EduAtom: No clear causal claims found in the document.");
        return;
      }

      // Pass 2: Resolution
      const resolutionResult = await resolveConcepts(allExtracted, graphData.nodes);
      
      const newSeedlings: string[] = [];
      const updatedNodes: string[] = [];
      const newWikiPages = [...wikiPages];
      const newNodes = [...graphData.nodes];
      const newLinks = [...graphData.links];

      for (const res of resolutionResult.resolutions) {
        if (res.action === 'create') {
          const concept = allExtracted.find(c => c.title === res.candidate_title);
          if (concept) {
            const newNode: Node = {
              id: res.new_node_id,
              label: concept.title,
              type: 'concept',
              description: concept.evidence_quote,
              maturity: 'seedling',
              confidence: concept.confidence_in_source,
              color: '#fbbf24'
            };
            newNodes.push(newNode);
            newWikiPages.push({
              id: newNode.id,
              title: newNode.label,
              content: `# ${newNode.label}\n\n${concept.evidence_quote}`,
              maturity: 'seedling',
              confidence: newNode.confidence,
              lastCompiled: new Date().toISOString()
            });
            newSeedlings.push(newNode.label);
          }
        } else if (res.action === 'match') {
          const matchedNode = newNodes.find(n => n.id === res.matched_node_id);
          if (matchedNode) {
            matchedNode.maturity = 'budding';
            updatedNodes.push(matchedNode.label);
          }
        }
      }

      // Pass 3: Edge Inference
      if (newSeedlings.length > 0 && newNodes.length > 1) {
        const nodesToLink = newNodes.slice(-5); 
        for (let i = 0; i < nodesToLink.length; i++) {
          for (let j = i + 1; j < nodesToLink.length; j++) {
            const edgeResult = await inferEdges(nodesToLink[i].label, nodesToLink[j].label);
            if (edgeResult.edge_exists) {
              newLinks.push({
                source: nodesToLink[i].id,
                target: nodesToLink[j].id,
                type: edgeResult.edge.type,
                direction: edgeResult.edge.direction,
                order: edgeResult.edge.order,
                confidence: edgeResult.edge.confidence,
                reasoning: edgeResult.edge.reasoning
              });
            }
          }
        }
      }

      // Pass 4: Missions & Cards
      const [newMissions, newCards] = await Promise.all([
        generateMissions(data.text),
        generateFlashcards(data.text)
      ]);
      
      const initializedCards = newCards.map((c: any) => ({
        ...c,
        interval: 0,
        repetition: 0,
        easeFactor: 2.5,
        nextReview: Date.now()
      }));

      // UPDATE DOCUMENT IN LIBRARY
      setLibrary(prev => prev.map(d => d.id === doc.id ? {
        ...d,
        graph: { nodes: newNodes, links: newLinks },
        missions: newMissions,
        flashcards: initializedCards,
        processing: false
      } : d));

      // Sync current view if this is the active doc
      setWikiPages(newWikiPages);
      setGraphData({ nodes: newNodes, links: newLinks });
      setMissions(newMissions);
      setFlashcards(prev => [...prev, ...initializedCards]);
      
      const newEntry: ChangelogEntry = {
        date: new Date().toISOString(),
        seedlings: newSeedlings,
        updated: updatedNodes,
        promoted: []
      };
      setChangelog(prev => [newEntry, ...prev]);
      toast.success("EduAtom: Knowledge Graph & Missions Updated!");

    } catch (error) {
      console.error("AI Insight error:", error);
      setLibrary(prev => prev.map(d => d.id === doc.id ? { ...d, processing: false } : d));
      toast.error("EduAtom: Background processing failed, but document is available.");
    }
  };

  const handleSwitchDoc = (docId: string) => {
    const doc = library.find(d => d.id === docId);
    if (doc) {
      setActiveDocId(docId);
      setText(doc.text);
      setChunks(doc.chunks);
      setMissions(doc.missions);
      setNarrativeState(
        Object.fromEntries(
          Object.entries(doc.narratives || {}).map(([k, v]) => [k, { loading: false, text: v.text, style: v.style }])
        )
      );
      setIllustrationState(
        Object.fromEntries(
          Object.entries(doc.illustrations || {}).map(([k, v]) => [k, { loading: false, url: v.url }])
        )
      );
      setMindmapState(
        Object.fromEntries(
          Object.entries(doc.mindmaps || {}).map(([k, v]) => [k, { loading: false, code: v.code }])
        )
      );
      setTutorState(
        Object.fromEntries(
          Object.entries(doc.tutorExplanations || {}).map(([k, v]) => [k, { loading: false, text: v.text }])
        )
      );
    }
  };

  const handleDeleteDoc = (docId: string, e: React.MouseEvent) => {
    e.stopPropagation();
    if (confirm("Remove this document from your Global Brain?")) {
      const updatedLibrary = library.filter(d => d.id !== docId);
      setLibrary(updatedLibrary);
      if (activeDocId === docId) {
        if (updatedLibrary.length > 0) {
          handleSwitchDoc(updatedLibrary[0].id);
        } else {
          setActiveDocId(null);
          setText("");
          setChunks([]);
          setMissions([]);
        }
      }
      updateGlobalGraph(updatedLibrary);
      toast.info("Document removed.");
    }
  };

  const handleMemoryWalk = () => {
    if (!text || graphData.nodes.length === 0) return;
    const synth = window.speechSynthesis;
    if (isSpeaking) {
      synth.cancel();
      setIsSpeaking(false);
      setHoverNode(null);
      return;
    }

    setIsSpeaking(true);
    toast.info("Starting Cinematic Memory Walk...");
    
    let index = 0;
    const nodesToVisit = graphData.nodes.slice(0, 10); // Limit to first 10 for demo

    const speakNext = () => {
      if (index >= nodesToVisit.length) {
        setIsSpeaking(false);
        setHoverNode(null);
        graphRef.current?.zoomToFit(1000);
        return;
      }

      const node = nodesToVisit[index] as any;
      // Cinematic zoom and center
      graphRef.current?.centerAt(node.x, node.y, 2000);
      graphRef.current?.zoom(3, 2000);
      setHoverNode(node.id);

      const utterance = new SpeechSynthesisUtterance(`${node.label}. ${node.description || ''}`);
      utterance.rate = 0.9; // Slightly slower for clarity
      utterance.onend = () => {
        index++;
        setTimeout(speakNext, 500); // Small pause between nodes
      };
      synth.speak(utterance);
    };

    speakNext();
  };

  const handleSimulation = async () => {
    if (!simInput.trim()) return;
    const userMsg = { role: "user" as const, content: simInput };
    setSimulationMessages(prev => [...prev, userMsg]);
    setSimInput("");
    setLoading(true);

    try {
      const graphContext = JSON.stringify(graphData.links.map(l => ({
        from: typeof l.source === 'object' ? l.source.label : l.source,
        to: typeof l.target === 'object' ? l.target.label : l.target,
        type: l.type,
        direction: l.direction,
        reasoning: l.reasoning
      })));
      const prompt = `SIMULATION REQUEST: ${simInput}\n\nCURRENT CAUSAL GRAPH: ${graphContext}\n\nBased on this causal graph and the source documents, simulate the second-order effects of this change. Trace the impact through the 'causes', 'enables', and 'constrains' links. Identify potential contradictions or tensions.`;
      const response = await askGemini(prompt, library.map(d => d.text).join("\n\n").substring(0, 20000));
      setSimulationMessages(prev => [...prev, { role: "ai", content: response || "Simulation failed." }]);
    } catch (error) {
      toast.error("Simulation failed.");
    } finally {
      setLoading(false);
    }
  };

  const handleTextSelection = () => {
    const selection = window.getSelection();
    if (selection && selection.toString().trim().length > 0) {
      const range = selection.getRangeAt(0);
      const rect = range.getBoundingClientRect();
      setSelectionInfo({
        text: selection.toString().trim(),
        x: rect.left + window.scrollX,
        y: rect.top + window.scrollY - 40
      });
    } else {
      setSelectionInfo(null);
    }
  };

  const handleSendMessage = async () => {
    if (!input.trim()) return;

    const userMessage = { role: "user" as const, content: input };
    setMessages((prev) => [...prev, userMessage]);
    setInput("");
    setLoading(true);

    try {
      const aiResponse = await askGemini(input, text);
      setMessages((prev) => [...prev, { role: "ai", content: aiResponse || "No response" }]);
      
      // Auto-generate recall questions for the response
      if (aiResponse) {
        const newCards = await generateFlashcards(aiResponse);
        const initializedCards = newCards.map((c: any) => ({
          ...c,
          interval: 0,
          repetition: 0,
          easeFactor: 2.5,
          nextReview: Date.now()
        }));
        setFlashcards(prev => [...prev, ...initializedCards]);
      }
    } catch (error) {
      toast.error("Failed to get AI response");
    } finally {
      setLoading(false);
    }
  };

  const updateSM2 = (cardId: string, quality: number) => {
    setFlashcards(prev => prev.map(card => {
      if (card.id !== cardId) return card;

      let { interval, repetition, easeFactor } = card;

      if (quality >= 3) {
        if (repetition === 0) interval = 1;
        else if (repetition === 1) interval = 6;
        else interval = Math.round(interval * easeFactor);
        repetition += 1;
      } else {
        repetition = 0;
        interval = 1;
      }

      easeFactor = easeFactor + (0.1 - (5 - quality) * (0.08 + (5 - quality) * 0.02));
      if (easeFactor < 1.3) easeFactor = 1.3;

      const nextReview = Date.now() + interval * 24 * 60 * 60 * 1000;

      return { ...card, interval, repetition, easeFactor, nextReview, lastReviewed: Date.now() };
    }));
  };

  const handleCreateInlineCard = async () => {
    if (!selectionInfo) return;
    setLoading(true);
    try {
      const newCards = await generateFlashcards(selectionInfo.text);
      const initializedCards = newCards.map((c: any) => ({
        ...c,
        interval: 0,
        repetition: 0,
        easeFactor: 2.5,
        nextReview: Date.now()
      }));
      setFlashcards(prev => [...prev, ...initializedCards]);
      toast.success(`Generated ${newCards.length} cards from selection`);
      setSelectionInfo(null);
    } catch (error) {
      toast.error("Failed to generate cards");
    } finally {
      setLoading(false);
    }
  };

  const handleNodeClick = (node: any) => {
    const downstream = getDownstreamChain(node.id, graphData, 0, cascadeDepth);
    setHighlightedNodes(downstream);
    
    const links = new Set();
    graphData.links.forEach(l => {
      const sourceId = typeof l.source === 'object' ? l.source.id : l.source;
      const targetId = typeof l.target === 'object' ? l.target.id : l.target;
      if (downstream.has(sourceId) && downstream.has(targetId)) {
        links.add(l);
      }
    });
    setHighlightedLinks(links);

    // Generate Cascade Tree
    const tree = generateCascadeTree(node.id, graphData, 0, 3);
    setCascadeTree(tree);
    
    if (node.sourceChunkId !== undefined) {
      const element = document.getElementById(`chunk-${node.sourceChunkId}`);
      if (element) {
        element.scrollIntoView({ behavior: 'smooth', block: 'center' });
        element.classList.add('ring-4', 'ring-blue-500/50', 'bg-blue-50/50');
        setTimeout(() => {
          element.classList.remove('ring-4', 'ring-blue-500/50', 'bg-blue-50/50');
        }, 2000);
      }
    }
    
    toast.info(`Showing causal chain for: ${node.label}`);
  };

  function generateCascadeTree(nodeId: string, data: GraphData, depth: number, maxDepth: number): any {
    const node = data.nodes.find(n => n.id === nodeId);
    if (!node || depth >= maxDepth) return { id: nodeId, label: node?.label || nodeId, children: [] };

    const children = data.links
      .filter(l => {
        const sourceId = typeof l.source === 'object' ? l.source.id : l.source;
        return sourceId === nodeId;
      })
      .map(l => {
        const targetId = typeof l.target === 'object' ? l.target.id : l.target;
        return {
          ...generateCascadeTree(targetId, data, depth + 1, maxDepth),
          edgeType: l.type,
          direction: l.direction,
          order: l.order,
          confidence: l.confidence,
          reasoning: l.reasoning
        };
      });

    return {
      id: nodeId,
      label: node.label,
      maturity: node.maturity,
      confidence: node.confidence,
      children
    };
  }

  function getDownstreamChain(nodeId: string, data: GraphData, depth: number, maxDepth: number): Set<string> {
    const result = new Set<string>([nodeId]);
    if (depth >= maxDepth) return result;

    data.links
      .filter(l => {
        const sourceId = typeof l.source === 'object' ? l.source.id : l.source;
        return sourceId === nodeId;
      })
      .forEach(l => {
        const targetId = typeof l.target === 'object' ? l.target.id : l.target;
        const subChain = getDownstreamChain(targetId, data, depth + 1, maxDepth);
        subChain.forEach(id => result.add(id));
      });
    return result;
  }

  const filteredChunks = chunks.filter(chunk => 
    chunk.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const dueCards = flashcards.filter(c => !c.nextReview || c.nextReview <= Date.now());
  const currentReviewCard = dueCards[reviewIndex];

  return (
    <div className={`flex h-screen transition-colors duration-500 overflow-hidden ${
      vibe === 'bloomberg' ? 'bg-[#000000] text-[#00FF00] font-mono' : 'bg-neutral-50 text-neutral-900 font-sans'
    }`}>
      <Toaster position="top-right" />
      
      {/* Sidebar: Document List & Navigation */}
      <div className={`transition-all duration-300 border-r flex flex-col ${
        isSidebarOpen ? 'w-80' : 'w-0 overflow-hidden'
      } ${vibe === 'bloomberg' ? 'border-[#00FF00]/20 bg-black' : 'border-neutral-200 bg-white'}`}>
        <div className="p-6 flex flex-col h-full">
          <div className="mb-8">
            <h1 className="text-2xl font-bold tracking-tight flex items-center gap-2 text-blue-600">
              <Brain className={vibe === 'bloomberg' ? 'text-[#00FF00]' : 'text-blue-600'} />
              <span className={vibe === 'bloomberg' ? 'text-[#00FF00]' : 'text-neutral-900'}>GraphMind</span>
            </h1>
            <p className="text-xs text-neutral-400 mt-1">Global Brain Knowledge Engine</p>
          </div>

          <div className="space-y-6 flex-1 overflow-y-auto pr-2">
            <section>
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-[10px] font-bold uppercase tracking-widest text-neutral-400 flex items-center gap-2">
                  <Library className="w-3 h-3" /> Personal Corpus
                </h3>
                <Button 
                  variant="ghost" 
                  size="icon" 
                  className="h-6 w-6 rounded-full hover:bg-blue-50 text-blue-600"
                  onClick={() => document.getElementById('file-upload')?.click()}
                >
                  <Plus className="w-3 h-3" />
                </Button>
              </div>
              
              <div className="space-y-2">
                {library.length === 0 ? (
                  <div 
                    className="p-6 border-2 border-dashed border-neutral-100 rounded-2xl text-center cursor-pointer hover:border-blue-200 hover:bg-blue-50/30 transition-all"
                    onClick={() => document.getElementById('file-upload')?.click()}
                  >
                    <Plus className="w-6 h-6 mx-auto mb-2 text-neutral-300" />
                    <p className="text-[10px] font-bold text-neutral-400 uppercase tracking-widest">Index Document</p>
                  </div>
                ) : (
                  library.map(doc => (
                    <button
                      key={doc.id}
                      onClick={() => handleSwitchDoc(doc.id)}
                      className={`w-full text-left p-3 rounded-xl border transition-all group relative ${
                        activeDocId === doc.id 
                          ? (vibe === 'bloomberg' ? 'bg-[#00FF00]/10 border-[#00FF00] text-[#00FF00]' : 'bg-blue-50 border-blue-200 text-blue-700')
                          : (vibe === 'bloomberg' ? 'bg-black border-[#00FF00]/10 text-[#00FF00]/60 hover:border-[#00FF00]/40' : 'bg-white border-neutral-100 hover:border-blue-100')
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2 truncate pr-2">
                          <p className="text-xs font-bold truncate">{doc.name}</p>
                          {doc.processing && <Loader2 className="w-3 h-3 animate-spin text-blue-500 shrink-0" />}
                        </div>
                        <button 
                          onClick={(e) => handleDeleteDoc(doc.id, e)}
                          className="opacity-0 group-hover:opacity-100 p-1 hover:bg-red-50 hover:text-red-500 rounded-md transition-all"
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      </div>
                      <p className="text-[9px] opacity-60 mt-1 uppercase tracking-tighter">{doc.chunks.length} Atoms</p>
                    </button>
                  ))
                )}
              </div>
            </section>

            <section>
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-[10px] font-bold uppercase tracking-widest text-neutral-400 flex items-center gap-2">
                  <Brain className="w-3 h-3" /> Memory Choice
                </h3>
                {dueCards.length > 0 && (
                  <Badge variant="outline" className="text-[9px] h-4 px-1 border-blue-200 text-blue-600">
                    {dueCards.length} Due
                  </Badge>
                )}
              </div>
              
              {dueCards.length > 0 ? (
                <Card className={`p-4 border-2 ${vibe === 'bloomberg' ? 'bg-black border-[#00FF00]/20' : 'bg-blue-50/50 border-blue-100'}`}>
                  <p className="text-[10px] font-bold text-neutral-400 uppercase mb-2">Active Retrieval</p>
                  <h4 className="text-xs font-bold leading-relaxed mb-4">{currentReviewCard?.question}</h4>
                  
                  {!isAnswerVisible ? (
                    <Button 
                      size="sm" 
                      className={`w-full h-8 text-[10px] font-bold uppercase tracking-widest ${
                        vibe === 'bloomberg' ? 'bg-[#00FF00] text-black' : 'bg-blue-600'
                      }`}
                      onClick={() => setIsAnswerVisible(true)}
                    >
                      Reveal Answer
                    </Button>
                  ) : (
                    <div className="space-y-4">
                      <div className={`p-3 rounded-lg text-[10px] font-medium ${vibe === 'bloomberg' ? 'bg-[#00FF00]/10 text-[#00FF00]' : 'bg-white text-blue-700 border border-blue-100'}`}>
                        {currentReviewCard?.answer}
                      </div>
                      <div className="grid grid-cols-4 gap-1">
                        {[
                          { q: 1, label: "Again", color: "bg-red-500" },
                          { q: 3, label: "Hard", color: "bg-orange-500" },
                          { q: 4, label: "Good", color: "bg-blue-500" },
                          { q: 5, label: "Easy", color: "bg-green-500" }
                        ].map(btn => (
                          <Button
                            key={btn.q}
                            size="sm"
                            className={`h-7 px-0 text-[8px] font-bold text-white ${btn.color}`}
                            onClick={() => {
                              updateSM2(currentReviewCard.id, btn.q);
                              setIsAnswerVisible(false);
                              // We don't need to increment reviewIndex because dueCards will filter out the updated card
                            }}
                          >
                            {btn.label}
                          </Button>
                        ))}
                      </div>
                    </div>
                  )}
                </Card>
              ) : (
                <div className="p-4 rounded-xl border border-dashed border-neutral-100 text-center">
                  <CheckCircle2 className="w-4 h-4 mx-auto mb-2 text-green-500 opacity-20" />
                  <p className="text-[9px] font-bold text-neutral-400 uppercase tracking-widest">Memory Optimized</p>
                </div>
              )}
            </section>

            <section>
              <h3 className="text-[10px] font-bold uppercase tracking-widest text-neutral-400 mb-4">Cognitive Tools</h3>
              <div className="grid grid-cols-1 gap-2">
                <Button 
                  variant="outline" 
                  className={`w-full justify-start gap-3 h-11 rounded-xl border-2 ${
                    vibe === 'bloomberg' ? 'bg-black border-[#00FF00]/20 text-[#00FF00] hover:bg-[#00FF00]/10' : 'bg-white border-neutral-100'
                  }`}
                  onClick={handleMemoryWalk}
                >
                  {isSpeaking ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
                  <span className="text-xs font-bold uppercase tracking-wider">Memory Walk</span>
                </Button>
                
                <Button 
                  variant="ghost" 
                  className="w-full justify-start gap-3 h-11 rounded-xl text-neutral-400 hover:text-red-500 hover:bg-red-50"
                  onClick={() => {
                    if (confirm("Clear your entire Global Brain? This cannot be undone.")) {
                      setLibrary([]);
                      setActiveDocId(null);
                      setText("");
                      setChunks([]);
                      setMissions([]);
                      setGraphData({ nodes: [], links: [] });
                      localStorage.removeItem("graphmind_library");
                      toast.info("Library cleared.");
                    }
                  }}
                >
                  <Trash2 className="w-4 h-4" />
                  <span className="text-xs font-bold uppercase tracking-wider">Clear Library</span>
                </Button>
              </div>
            </section>
          </div>
        </div>
      </div>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col relative overflow-hidden">
        {/* Shadow Interface Overlay */}
        {selectionInfo && (
          <div 
            className={`fixed z-[60] p-4 rounded-xl shadow-2xl border animate-in fade-in zoom-in-95 duration-200 max-w-xs ${
              vibe === 'bloomberg' ? 'bg-black border-[#00FF00] text-[#00FF00]' : 'bg-white border-neutral-200 text-neutral-900'
            }`}
            style={{ left: selectionInfo.x, top: selectionInfo.y }}
          >
            <div className="flex items-center gap-2 mb-2">
              <Zap className="w-4 h-4" />
              <span className="text-[10px] font-bold uppercase tracking-widest">Shadow Lens</span>
            </div>
            <p className="text-xs font-bold mb-2">"{selectionInfo.text}"</p>
            <div className="space-y-2">
              <Button 
                size="sm" 
                variant="outline" 
                className="w-full h-7 text-[10px] justify-start gap-2 border-neutral-200"
                onClick={handleCreateInlineCard}
              >
                <Brain className="w-3 h-3" /> Commit to Memory
              </Button>
              <Button size="sm" variant="outline" className="w-full h-7 text-[10px] justify-start gap-2 border-neutral-200">
                <ExternalLink className="w-3 h-3" /> Find Personal Anchor
              </Button>
            </div>
          </div>
        )}

        {/* Toggle Sidebar Button */}
        <Button
          variant="ghost"
          size="icon"
          className={`absolute left-0 top-1/2 -translate-y-1/2 z-50 rounded-r-full shadow-sm ${
            vibe === 'bloomberg' ? 'bg-black border-[#00FF00]/20 text-[#00FF00] hover:bg-[#00FF00]/10' : 'bg-white border-neutral-200 hover:bg-neutral-50'
          }`}
          onClick={() => setIsSidebarOpen(!isSidebarOpen)}
        >
          {isSidebarOpen ? <ChevronLeft className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
        </Button>

        {/* Header */}
        <header className={`h-16 border-b flex items-center justify-between px-6 shrink-0 z-10 ${
          vibe === 'bloomberg' ? 'bg-black border-[#00FF00]/20' : 'bg-white border-neutral-200'
        }`}>
          <div className="flex items-center gap-6">
            <div className="flex items-center gap-2">
              <Briefcase className={`w-5 h-5 ${vibe === 'bloomberg' ? 'text-[#00FF00]' : 'text-blue-600'}`} />
              <div className="flex flex-col">
                <div className="flex items-center gap-2">
                  <h2 className={`font-bold text-sm truncate max-w-[300px] ${vibe === 'bloomberg' ? 'text-[#00FF00]' : 'text-neutral-900'}`}>
                    {file ? file.name : (library.find(d => d.id === activeDocId)?.name || "No document selected")}
                  </h2>
                  {library.find(d => d.id === activeDocId)?.processing && (
                    <Badge variant="outline" className="animate-pulse bg-blue-50 text-blue-600 border-blue-200 text-[8px] h-4 px-1">
                      AI Compiling...
                    </Badge>
                  )}
                </div>
                <p className="text-[10px] text-neutral-400 font-bold uppercase tracking-widest">
                  {activeDocId ? `${library.find(d => d.id === activeDocId)?.chunks.length || 0} Atoms • Global Brain Synced` : "Ready to analyze"}
                </p>
              </div>
            </div>
            
            <Separator orientation="vertical" className="h-8 opacity-20" />

            <div className="hidden md:flex items-center gap-2 px-3 py-1 bg-blue-50 rounded-full">
              <div className="w-2 h-2 rounded-full bg-blue-500 animate-pulse" />
              <span className="text-xs font-bold text-blue-700 tracking-wide">Daily Drop: Episode 4/30</span>
            </div>
          </div>

          <div className="flex items-center gap-3">
            {chunks.length > 0 && (
              <Button 
                variant="outline" 
                size="sm" 
                onClick={() => setAppState("full_reader")}
                className={`gap-2 rounded-full h-8 ${vibe === 'bloomberg' ? 'border-[#00FF00]/50 text-[#00FF00] hover:bg-[#00FF00]/10' : 'border-neutral-200 text-neutral-600 hover:bg-neutral-50'}`}
              >
                <FileText className="w-4 h-4" />
                <span className="text-xs font-bold">Original Reader</span>
              </Button>
            )}

            {chunks.length > 0 && (
              <Button 
                variant="outline" 
                size="sm" 
                onClick={handleAutoNarrateAll} 
                disabled={isAutoNarrating}
                className={`gap-2 rounded-full h-8 ${vibe === 'bloomberg' ? 'border-[#00FF00]/50 text-[#00FF00] hover:bg-[#00FF00]/10' : 'border-blue-200 text-blue-600 hover:bg-blue-50'}`}
              >
                {isAutoNarrating ? <Loader2 className="w-4 h-4 animate-spin" /> : <BookOpen className="w-4 h-4" />}
                <span className="text-xs font-bold">{isAutoNarrating ? "Narrating..." : "Auto-Narrate All"}</span>
              </Button>
            )}

            <Button 
              variant="outline" 
              size="sm" 
              onClick={() => setIsPlayingAudio(!isPlayingAudio)} 
              className={`gap-2 rounded-full h-8 ${vibe === 'bloomberg' ? 'border-[#00FF00] text-[#00FF00] hover:bg-[#00FF00]/10' : ''}`}
            >
              {isPlayingAudio ? <PauseCircle className="w-4 h-4" /> : <Headphones className="w-4 h-4" />}
              <span className="text-xs font-bold">{isPlayingAudio ? "Playing" : "Gym Mode"}</span>
            </Button>
            
            <Button 
              variant="destructive" 
              size="sm" 
              onClick={() => setShowExhaustionProtocol(true)} 
              className="gap-2 rounded-full h-8 bg-red-50 hover:bg-red-100 text-red-600 border border-red-200 shadow-sm"
            >
              <BatteryLow className="w-4 h-4" />
              <span className="text-xs font-bold">11:59 PM Protocol</span>
            </Button>

            <Separator orientation="vertical" className="h-6 mx-2 opacity-20" />

            <div className="flex items-center gap-3">
              <Label htmlFor="vibe-mode" className="text-[10px] font-bold uppercase tracking-widest text-neutral-400">
                {vibe === 'bloomberg' ? 'Policy Lead' : 'Standard Mode'}
              </Label>
              <Switch 
                id="vibe-mode" 
                checked={vibe === 'bloomberg'} 
                onCheckedChange={(checked) => setVibe(checked ? 'bloomberg' : 'standard')}
                className="data-[state=checked]:bg-[#00FF00]"
              />
            </div>
          </div>
        </header>

        {/* Content View */}
        <main className="flex-1 overflow-hidden flex relative">
          {appState === "daily_drop" && (
            <div className="absolute inset-0 z-30 bg-white flex flex-col items-center justify-center p-8 animate-in fade-in duration-700">
              <div className="max-w-2xl w-full space-y-8">
                <div className="flex items-center gap-3 mb-8">
                  <div className="w-12 h-12 rounded-full bg-blue-600 flex items-center justify-center text-white shadow-lg shadow-blue-600/20">
                    <BookOpen className="w-6 h-6" />
                  </div>
                  <div>
                    <h2 className="text-2xl font-bold text-neutral-900 tracking-tight">The Daily Drop</h2>
                    <p className="text-sm text-neutral-500 font-medium">Episode 4/30 • 5 min read</p>
                  </div>
                </div>

                <div className="prose prose-xl max-w-none prose-neutral font-serif leading-loose">
                  <p className="first-letter:text-7xl first-letter:font-bold first-letter:text-neutral-900 first-letter:mr-3 first-letter:float-left">
                    In 1991, India had only enough foreign exchange reserves to cover three weeks of imports. The RBI had to physically airlift 47 tons of gold to the Bank of England to secure a loan. This was the ultimate liquidity crisis—when a nation literally pawns its family jewels to survive.
                  </p>
                  <p>
                    But how did we get there? It wasn't an overnight collapse. It was a slow bleed of fiscal deficit, where the government consistently spent more than it earned, funding the difference by printing money or borrowing heavily.
                  </p>
                  <p>
                    Today, the fiscal deficit is a closely watched number. It's not just an accounting metric; it's a measure of a government's discipline. When the Finance Minister announces a target of 4.5% of GDP, she is signaling to the world: "We are not going back to 1991."
                  </p>
                </div>

                <div className="bg-blue-50 border border-blue-100 p-8 rounded-3xl mt-12">
                  <h4 className="text-sm font-bold text-blue-800 uppercase tracking-widest mb-4">Thought Experiment</h4>
                  <p className="text-lg text-blue-900 italic mb-6">
                    If you were the Finance Minister, and a global pandemic wiped out 20% of your tax revenue, would you increase the fiscal deficit to fund relief, or cut spending to maintain discipline?
                  </p>
                  <Button 
                    className="w-full h-14 text-lg font-bold bg-blue-600 hover:bg-blue-700 text-white rounded-xl shadow-lg hover:shadow-xl transition-all"
                    onClick={() => setAppState("landing")}
                  >
                    I've read this. Continue to Session →
                  </Button>
                </div>
              </div>
            </div>
          )}

          {appState === "landing" && (
            <div className="absolute inset-0 z-20 bg-white flex flex-col items-center justify-center p-8 animate-in fade-in zoom-in-95 duration-500">
              <div className="max-w-2xl w-full space-y-8">
                <div className="text-center space-y-4">
                  <h1 className="text-4xl font-bold tracking-tight text-neutral-900">
                    Welcome back. It's {new Date().toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'})}.
                  </h1>
                  <p className="text-xl text-neutral-500">
                    How are you feeling right now?
                  </p>
                </div>

                <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                  <button 
                    onClick={() => { setEnergyLevel("wired"); setAppState("workspace"); }}
                    className="flex flex-col items-center p-6 border-2 border-neutral-100 rounded-3xl hover:border-blue-400 hover:bg-blue-50/50 transition-all group"
                  >
                    <div className="w-16 h-16 rounded-full bg-blue-100 flex items-center justify-center text-blue-600 mb-4 group-hover:scale-110 transition-transform">
                      <Terminal className="w-8 h-8" />
                    </div>
                    <h3 className="font-bold text-neutral-900 mb-1">Wired</h3>
                    <p className="text-xs text-neutral-500 text-center">Simulations, deep dives, full workspace.</p>
                  </button>

                  <button 
                    onClick={() => { setEnergyLevel("okay"); setAppState("reading"); }}
                    className="flex flex-col items-center p-6 border-2 border-neutral-100 rounded-3xl hover:border-amber-400 hover:bg-amber-50/50 transition-all group"
                  >
                    <div className="w-16 h-16 rounded-full bg-amber-100 flex items-center justify-center text-amber-600 mb-4 group-hover:scale-110 transition-transform">
                      <BookOpen className="w-8 h-8" />
                    </div>
                    <h3 className="font-bold text-neutral-900 mb-1">Okay</h3>
                    <p className="text-xs text-neutral-500 text-center">Just read stories. No heavy lifting.</p>
                  </button>

                  <button 
                    onClick={() => { setAppState("full_reader"); }}
                    className="flex flex-col items-center p-6 border-2 border-neutral-100 rounded-3xl hover:border-green-400 hover:bg-green-50/50 transition-all group"
                  >
                    <div className="w-16 h-16 rounded-full bg-green-100 flex items-center justify-center text-green-600 mb-4 group-hover:scale-110 transition-transform">
                      <FileText className="w-8 h-8" />
                    </div>
                    <h3 className="font-bold text-neutral-900 mb-1">Reader</h3>
                    <p className="text-xs text-neutral-500 text-center">Read the original document in full.</p>
                  </button>

                  <button 
                    onClick={() => { setEnergyLevel("wiped"); setShowExhaustionProtocol(true); setAppState("workspace"); }}
                    className="flex flex-col items-center p-6 border-2 border-neutral-100 rounded-3xl hover:border-red-400 hover:bg-red-50/50 transition-all group"
                  >
                    <div className="w-16 h-16 rounded-full bg-red-100 flex items-center justify-center text-red-600 mb-4 group-hover:scale-110 transition-transform">
                      <BatteryLow className="w-8 h-8" />
                    </div>
                    <h3 className="font-bold text-neutral-900 mb-1">Wiped</h3>
                    <p className="text-xs text-neutral-500 text-center">11:59 PM Protocol. Save the streak.</p>
                  </button>
                </div>

                {new Date().getDay() === 0 || new Date().getDay() === 6 ? (
                  <div className="mt-8">
                    <button 
                      onClick={() => { setAppState("weekend_deep_dive"); }}
                      className="w-full flex items-center justify-between p-6 border-2 border-purple-200 bg-purple-50 rounded-3xl hover:border-purple-400 hover:bg-purple-100 transition-all group"
                    >
                      <div className="flex items-center gap-4">
                        <div className="w-12 h-12 rounded-full bg-purple-200 flex items-center justify-center text-purple-700 group-hover:scale-110 transition-transform">
                          <Layers className="w-6 h-6" />
                        </div>
                        <div className="text-left">
                          <h3 className="font-bold text-purple-900 text-lg">Weekend Deep Dive</h3>
                          <p className="text-sm text-purple-700">A 45-minute continuous narrative arc on India's Fiscal Strategy.</p>
                        </div>
                      </div>
                      <ChevronRight className="w-6 h-6 text-purple-400 group-hover:text-purple-700 transition-colors" />
                    </button>
                  </div>
                ) : null}

                <div className="flex justify-center pt-8">
                  <Button variant="ghost" className="text-neutral-400 hover:text-neutral-900" onClick={() => setAppState("workspace")}>
                    Skip and open workspace
                  </Button>
                </div>
              </div>
            </div>
          )}

          {appState === "reading" && (
            <div className="absolute inset-0 z-20 bg-[#FAFAFA] overflow-y-auto animate-in slide-in-from-bottom-10 duration-500">
              <div className="max-w-3xl mx-auto py-24 px-8">
                <Button 
                  variant="ghost" 
                  className="mb-12 text-neutral-400 hover:text-neutral-900"
                  onClick={() => setAppState("workspace")}
                >
                  <ChevronLeft className="w-4 h-4 mr-2" /> Back to Workspace
                </Button>

                <div className="flex justify-center mb-16">
                  <div className="bg-neutral-100 p-1 rounded-full inline-flex">
                    <button 
                      className={`px-6 py-2 rounded-full text-sm font-bold transition-all ${readingMode === 'document' ? 'bg-white shadow-sm text-neutral-900' : 'text-neutral-500 hover:text-neutral-700'}`}
                      onClick={() => setReadingMode('document')}
                    >
                      Document Order
                    </button>
                    <button 
                      className={`px-6 py-2 rounded-full text-sm font-bold transition-all flex items-center gap-2 ${readingMode === 'book' ? 'bg-white shadow-sm text-purple-600' : 'text-neutral-500 hover:text-neutral-700'}`}
                      onClick={() => setReadingMode('book')}
                    >
                      <BookOpen className="w-4 h-4" />
                      One Story Mode
                    </button>
                  </div>
                </div>
                
                {readingMode === 'document' ? (
                  <div className="space-y-24">
                    {chunks.map((chunk, idx) => (
                      <div key={idx} className="prose prose-xl max-w-none prose-neutral font-serif leading-loose">
                        {narrativeState[idx] && !narrativeState[idx].loading ? (
                          <>
                            <ReactMarkdown
                              components={{
                                a: ({ node, ...props }) => {
                                  if (props.href?.startsWith('#deep-dive:')) {
                                    const term = props.href.split(':')[1].replace(/_/g, ' ');
                                    return (
                                      <button 
                                        className="text-blue-600 font-bold underline decoration-blue-300 underline-offset-4 hover:bg-blue-50 transition-colors rounded px-1"
                                        onClick={(e) => {
                                          e.preventDefault();
                                          handleDeepDive(term);
                                        }}
                                      >
                                        {props.children}
                                      </button>
                                    );
                                  }
                                  return <a {...props} />;
                                }
                              }}
                            >
                              {narrativeState[idx].text}
                            </ReactMarkdown>
                            {/* Curiosity Bridge */}
                            {idx < chunks.length - 1 && (
                              <div className="mt-12 pt-8 border-t border-neutral-200 text-center">
                                <p className="text-lg italic text-neutral-500 mb-4">
                                  But that's only half the story. The real challenge lies in what happens next...
                                </p>
                                <Button variant="outline" className="rounded-full" onClick={() => {
                                  document.getElementById(`reading-chunk-${idx + 1}`)?.scrollIntoView({ behavior: 'smooth' });
                                }}>
                                  Continue reading <ChevronRight className="w-4 h-4 ml-2" />
                                </Button>
                              </div>
                            )}
                          </>
                        ) : (
                          <div className="flex flex-col items-center justify-center p-12 border border-dashed rounded-3xl border-neutral-200 bg-white text-center">
                            <BookOpen className="w-12 h-12 text-neutral-300 mb-4" />
                            <h4 className="text-xl font-bold text-neutral-700 mb-2">Chapter Not Narrated</h4>
                            <p className="text-neutral-500 mb-6">This section hasn't been transformed into a story yet.</p>
                            <div className="flex gap-3">
                              <Button onClick={() => handleRewriteAsStory(idx, chunk)} size="lg" className="rounded-full shadow-lg">
                                Generate Story
                              </Button>
                              <Button onClick={() => setAppState("full_reader")} variant="outline" size="lg" className="rounded-full">
                                Read Original
                              </Button>
                            </div>
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="space-y-24">
                    {!bookOutline ? (
                      <div className="flex flex-col items-center justify-center p-16 border-2 border-dashed rounded-3xl border-purple-200 bg-purple-50/50 text-center">
                        <Layers className="w-16 h-16 text-purple-300 mb-6" />
                        <h2 className="text-3xl font-bold text-purple-900 font-serif mb-4">The Book Engine</h2>
                        <p className="text-lg text-purple-700 mb-8 max-w-md">
                          Transform this fragmented document into a single, continuous narrative arc. We'll identify the hidden plot, recurring characters, and rearrange the sections for optimal flow.
                        </p>
                        <Button 
                          onClick={handleGenerateBook} 
                          size="lg" 
                          disabled={isGeneratingBook}
                          className="rounded-full shadow-xl bg-purple-600 hover:bg-purple-700 text-white h-14 px-8 text-lg"
                        >
                          {isGeneratingBook ? (
                            <><Loader2 className="w-5 h-5 mr-2 animate-spin" /> Architecting Narrative...</>
                          ) : (
                            <><BookOpen className="w-5 h-5 mr-2" /> Generate One Story</>
                          )}
                        </Button>
                      </div>
                    ) : (
                      <div className="space-y-32">
                        <div className="text-center mb-16">
                          <h1 className="text-4xl font-bold text-neutral-900 font-serif mb-6">The Hidden Plot</h1>
                          <p className="text-xl text-neutral-600 font-serif italic max-w-2xl mx-auto leading-relaxed">
                            {bookOutline.coreTension}
                          </p>
                        </div>
                        
                        {bookOutline.chapters.map((chapter: any, idx: number) => (
                          <div key={idx} className="prose prose-xl max-w-none prose-neutral font-serif leading-loose relative">
                            <div className="text-center mb-12">
                              <span className="text-sm font-bold text-purple-400 uppercase tracking-widest mb-2 block">Chapter {idx + 1}</span>
                              <h2 className="text-3xl font-bold text-neutral-900 m-0">{chapter.title}</h2>
                            </div>
                            
                            {bookChapters[idx] && !bookChapters[idx].loading ? (
                              <>
                                <ReactMarkdown
                                  components={{
                                    a: ({ node, ...props }) => {
                                      if (props.href?.startsWith('#deep-dive:')) {
                                        const term = props.href.split(':')[1].replace(/_/g, ' ');
                                        return (
                                          <button 
                                            className="text-purple-600 font-bold underline decoration-purple-300 underline-offset-4 hover:bg-purple-50 transition-colors rounded px-1"
                                            onClick={(e) => {
                                              e.preventDefault();
                                              handleDeepDive(term);
                                            }}
                                          >
                                            {props.children}
                                          </button>
                                        );
                                      }
                                      return <a {...props} />;
                                    }
                                  }}
                                >
                                  {bookChapters[idx].text}
                                </ReactMarkdown>
                                {idx < bookOutline.chapters.length - 1 && (
                                  <div className="flex justify-center mt-16">
                                    <div className="w-1 h-16 bg-gradient-to-b from-purple-200 to-transparent rounded-full" />
                                  </div>
                                )}
                              </>
                            ) : (
                              <div className="flex flex-col items-center justify-center py-12">
                                <Loader2 className="w-8 h-8 text-purple-300 animate-spin mb-4" />
                                <p className="text-purple-500 italic">Writing chapter...</p>
                              </div>
                            )}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>
          )}

          {appState === "weekend_deep_dive" && (
            <div className="absolute inset-0 z-20 bg-[#FDFBF7] overflow-y-auto animate-in slide-in-from-bottom-10 duration-500">
              <div className="sticky top-0 bg-[#FDFBF7]/90 backdrop-blur-md border-b border-purple-100 p-4 flex items-center justify-between z-30">
                <Button 
                  variant="ghost" 
                  className="text-purple-600 hover:text-purple-900 hover:bg-purple-50"
                  onClick={() => setAppState("workspace")}
                >
                  <ChevronLeft className="w-4 h-4 mr-2" /> Exit Deep Dive
                </Button>
                <div className="flex items-center gap-4">
                  <span className="text-xs font-bold text-purple-400 uppercase tracking-widest">Weekend Deep Dive</span>
                  <div className="w-32 h-2 bg-purple-100 rounded-full overflow-hidden">
                    <div className="h-full bg-purple-500 w-1/3 rounded-full" />
                  </div>
                </div>
              </div>
              
              <div className="max-w-3xl mx-auto py-16 px-8">
                <div className="text-center mb-24">
                  <Layers className="w-16 h-16 text-purple-300 mx-auto mb-6" />
                  <h1 className="text-5xl font-bold text-neutral-900 font-serif mb-4">India's Fiscal Strategy</h1>
                  <p className="text-xl text-neutral-500 font-serif italic">A continuous narrative arc.</p>
                </div>

                <div className="space-y-32">
                  {!bookOutline ? (
                    <div className="flex flex-col items-center justify-center p-16 border-2 border-dashed rounded-3xl border-purple-200 bg-purple-50/50 text-center">
                      <Layers className="w-16 h-16 text-purple-300 mb-6" />
                      <h2 className="text-3xl font-bold text-purple-900 font-serif mb-4">The Book Engine</h2>
                      <p className="text-lg text-purple-700 mb-8 max-w-md">
                        Transform this fragmented document into a single, continuous narrative arc. We'll identify the hidden plot, recurring characters, and rearrange the sections for optimal flow.
                      </p>
                      
                      <div className="mb-8 w-full max-w-xs">
                        <label className="block text-sm font-bold text-purple-900 mb-2">Choose the Author's Voice</label>
                        <select 
                          value={bookStyle}
                          onChange={(e) => setBookStyle(e.target.value)}
                          className="w-full p-3 rounded-xl border-2 border-purple-200 bg-white text-purple-900 font-medium focus:ring-2 focus:ring-purple-500 outline-none"
                        >
                          {NARRATIVE_STYLES.map(style => (
                            <option key={style} value={style}>{style}</option>
                          ))}
                        </select>
                      </div>

                      <Button 
                        onClick={handleGenerateBook} 
                        size="lg" 
                        disabled={isGeneratingBook}
                        className="rounded-full shadow-xl bg-purple-600 hover:bg-purple-700 text-white h-14 px-8 text-lg"
                      >
                        {isGeneratingBook ? (
                          <><Loader2 className="w-5 h-5 mr-2 animate-spin" /> Architecting Narrative...</>
                        ) : (
                          <><BookOpen className="w-5 h-5 mr-2" /> Generate One Story</>
                        )}
                      </Button>
                    </div>
                  ) : (
                    <div className="space-y-32">
                      <div className="text-center mb-16">
                        <h1 className="text-4xl font-bold text-neutral-900 font-serif mb-6">The Hidden Plot</h1>
                        <p className="text-xl text-neutral-600 font-serif italic max-w-2xl mx-auto leading-relaxed">
                          {bookOutline.coreTension}
                        </p>
                      </div>
                      
                      {bookOutline.chapters.map((chapter: any, idx: number) => (
                        <div key={idx} className="prose prose-xl max-w-none prose-neutral font-serif leading-loose relative">
                          <div className="text-center mb-12">
                            <span className="text-sm font-bold text-purple-400 uppercase tracking-widest mb-2 block">Chapter {idx + 1}</span>
                            <h2 className="text-3xl font-bold text-neutral-900 m-0">{chapter.title}</h2>
                          </div>
                          
                          {bookChapters[idx] && !bookChapters[idx].loading ? (
                            <>
                              <ReactMarkdown
                                components={{
                                  a: ({ node, ...props }) => {
                                    if (props.href?.startsWith('#deep-dive:')) {
                                      const term = props.href.split(':')[1].replace(/_/g, ' ');
                                      return (
                                        <button 
                                          className="text-purple-600 font-bold underline decoration-purple-300 underline-offset-4 hover:bg-purple-50 transition-colors rounded px-1"
                                          onClick={(e) => {
                                            e.preventDefault();
                                            handleDeepDive(term);
                                          }}
                                        >
                                          {props.children}
                                        </button>
                                      );
                                    }
                                    return <a {...props} />;
                                  }
                                }}
                              >
                                {bookChapters[idx].text}
                              </ReactMarkdown>
                              {idx < bookOutline.chapters.length - 1 && (
                                <div className="flex justify-center mt-16">
                                  <div className="w-1 h-16 bg-gradient-to-b from-purple-200 to-transparent rounded-full" />
                                </div>
                              )}
                            </>
                          ) : (
                            <div className="flex flex-col items-center justify-center py-12">
                              <Loader2 className="w-8 h-8 text-purple-300 animate-spin mb-4" />
                              <p className="text-purple-500 italic">Writing chapter...</p>
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* Left Side: Document View */}
          <div className={`flex-1 relative overflow-hidden ${
            vibe === 'bloomberg' ? 'bg-[#050505]' : 'bg-white'
          }`}>
            {chunks.length > 0 ? (
              <ScrollArea className="h-full" onMouseUp={handleTextSelection}>
                <div className="max-w-3xl mx-auto py-16 px-8 space-y-16">
                  
                  {/* Story Mode Toggle */}
                  <div className={`flex items-center justify-between p-4 rounded-2xl border ${vibe === 'bloomberg' ? 'bg-[#111] border-[#00FF00]/20' : 'bg-neutral-50 border-neutral-200'}`}>
                    <div className="flex items-center gap-3">
                      <div className={`w-10 h-10 rounded-full flex items-center justify-center ${vibe === 'bloomberg' ? 'bg-[#00FF00]/10' : 'bg-white shadow-sm'}`}>
                        <BookOpen className={`w-5 h-5 ${vibe === 'bloomberg' ? 'text-[#00FF00]' : 'text-blue-600'}`} />
                      </div>
                      <div>
                        <h3 className={`font-bold text-sm ${vibe === 'bloomberg' ? 'text-[#00FF00]' : 'text-neutral-900'}`}>Story Mode</h3>
                        <p className={`text-xs ${vibe === 'bloomberg' ? 'text-[#00FF00]/60' : 'text-neutral-500'}`}>Convert dry text into engaging narratives</p>
                      </div>
                    </div>
                    <Switch 
                      checked={isStoryMode} 
                      onCheckedChange={setIsStoryMode}
                      className={vibe === 'bloomberg' ? 'data-[state=checked]:bg-[#00FF00]' : 'data-[state=checked]:bg-blue-600'}
                    />
                  </div>

                  {chunks.map((chunk, idx) => (
                    <div 
                      key={idx} 
                      id={`chunk-${idx}`}
                      className={`group relative leading-relaxed text-lg transition-all duration-500 ${
                        vibe === 'bloomberg' ? 'text-[#00FF00] font-mono' : 'text-neutral-800 font-serif'
                      }`}
                    >
                      <div className={`markdown-body prose prose-lg max-w-none ${
                        vibe === 'bloomberg' ? 'prose-invert prose-green' : 'prose-neutral'
                      }`}>
                        {isStoryMode ? (
                          narrativeState[idx] && !narrativeState[idx].loading ? (
                            <div className="space-y-6">
                              <div className={`text-xs font-bold uppercase tracking-widest mb-4 pb-2 border-b ${vibe === 'bloomberg' ? 'text-[#00FF00]/60 border-[#00FF00]/20' : 'text-amber-600 border-amber-200'}`}>
                                Narrative Style: {narrativeState[idx].style}
                              </div>
                              <ReactMarkdown
                                components={{
                                  a: ({ node, ...props }) => {
                                    if (props.href?.startsWith('#deep-dive:')) {
                                      const term = props.href.split(':')[1].replace(/_/g, ' ');
                                      return (
                                        <button 
                                          className="text-blue-600 font-bold underline decoration-blue-300 underline-offset-4 hover:bg-blue-50 transition-colors rounded px-1"
                                          onClick={(e) => {
                                            e.preventDefault();
                                            handleDeepDive(term);
                                          }}
                                        >
                                          {props.children}
                                        </button>
                                      );
                                    }
                                    return <a {...props} />;
                                  }
                                }}
                              >
                                {narrativeState[idx].text}
                              </ReactMarkdown>
                              {/* My Take Section */}
                              <div className={`mt-8 pt-6 border-t ${vibe === 'bloomberg' ? 'border-[#00FF00]/20' : 'border-neutral-200'}`}>
                                <details className="group">
                                  <summary className={`flex items-center gap-2 cursor-pointer list-none text-sm font-bold transition-colors ${
                                    vibe === 'bloomberg' ? 'text-[#00FF00]/60 hover:text-[#00FF00]' : 'text-neutral-500 hover:text-neutral-800'
                                  }`}>
                                    <PenTool className="w-4 h-4" />
                                    My Take
                                    {myTakes[idx] && <div className={`w-2 h-2 rounded-full ${vibe === 'bloomberg' ? 'bg-[#00FF00]' : 'bg-amber-500'}`} />}
                                  </summary>
                                  <div className="mt-4">
                                    <textarea 
                                      className={`w-full p-4 rounded-xl border text-sm focus:ring-2 outline-none resize-none min-h-[100px] ${
                                        vibe === 'bloomberg' 
                                          ? 'bg-black border-[#00FF00]/30 text-[#00FF00] focus:ring-[#00FF00]/50 placeholder:text-[#00FF00]/30' 
                                          : 'bg-white border-neutral-200 text-neutral-900 focus:ring-amber-500 placeholder:text-neutral-400'
                                      }`}
                                      placeholder="Write your insight here. This will feed into future compilations..."
                                      value={myTakes[idx] || ""}
                                      onChange={(e) => setMyTakes(prev => ({ ...prev, [idx]: e.target.value }))}
                                    />
                                  </div>
                                </details>
                              </div>
                            </div>
                          ) : narrativeState[idx]?.loading ? (
                            <div className="flex flex-col items-center justify-center p-12 border border-dashed rounded-2xl border-neutral-200 bg-neutral-50/50">
                              <Loader2 className="w-8 h-8 animate-spin text-neutral-400 mb-4" />
                              <span className="text-sm font-bold text-neutral-500">The AI is rewriting this section as a story...</span>
                            </div>
                          ) : (
                            <div className="flex flex-col items-center justify-center p-12 border border-dashed rounded-2xl border-neutral-200 bg-neutral-50/50 text-center">
                              <BookOpen className="w-10 h-10 text-neutral-300 mb-4" />
                              <h4 className="text-lg font-bold text-neutral-700 mb-2">Textbook Mode Active</h4>
                              <p className="text-sm font-medium text-neutral-500 mb-6 max-w-sm">This section hasn't been narrated yet. Click below to transform this dry text into an engaging story.</p>
                              <Button onClick={() => handleRewriteAsStory(idx, chunk)} size="lg" className="rounded-full shadow-lg">
                                Generate Story
                              </Button>
                            </div>
                          )
                        ) : (
                          <ReactMarkdown>
                            {chunk}
                          </ReactMarkdown>
                        )}
                      </div>
                      
                      {/* Visualizations & Tutor UI - Sleek Inline Actions */}
                      <div className="mt-6 flex flex-col items-start opacity-0 group-hover:opacity-100 transition-opacity duration-300">
                        <div className="flex gap-2 flex-wrap">
                          <Button 
                            onClick={() => handleRewriteAsStory(idx, chunk)} 
                            variant="ghost" 
                            size="sm" 
                            className={`rounded-full h-8 px-3 text-xs font-medium transition-all ${
                              vibe === 'bloomberg' 
                                ? 'text-[#00FF00] hover:bg-[#00FF00]/10' 
                                : 'text-neutral-500 hover:text-neutral-900 hover:bg-neutral-100'
                            }`}
                          >
                            <BookOpen className="w-3.5 h-3.5 mr-1.5" /> 
                            {narrativeState[idx]?.loading ? "Drafting..." : "Story"}
                          </Button>

                          <Button 
                            onClick={() => handleIllustrate(idx, chunk)} 
                            variant="ghost" 
                            size="sm" 
                            className={`rounded-full h-8 px-3 text-xs font-medium transition-all ${
                              vibe === 'bloomberg' 
                                ? 'text-[#00FF00] hover:bg-[#00FF00]/10' 
                                : 'text-neutral-500 hover:text-neutral-900 hover:bg-neutral-100'
                            }`}
                          >
                            <ImageIcon className="w-3.5 h-3.5 mr-1.5" /> 
                            {illustrationState[idx]?.loading ? "Drawing..." : "Illustrate"}
                          </Button>

                          <Button 
                            onClick={() => handleConnectDots(idx, chunk)} 
                            variant="ghost" 
                            size="sm" 
                            className={`rounded-full h-8 px-3 text-xs font-medium transition-all ${
                              vibe === 'bloomberg' 
                                ? 'text-[#00FF00] hover:bg-[#00FF00]/10' 
                                : 'text-neutral-500 hover:text-neutral-900 hover:bg-neutral-100'
                            }`}
                          >
                            <GitMerge className="w-3.5 h-3.5 mr-1.5" /> 
                            {mindmapState[idx]?.loading ? "Mapping..." : "Map"}
                          </Button>

                          <Button 
                            onClick={() => handleAskTutor(idx, chunk)} 
                            variant="ghost" 
                            size="sm" 
                            className={`rounded-full h-8 px-3 text-xs font-medium transition-all ${
                              vibe === 'bloomberg' 
                                ? 'text-[#00FF00] hover:bg-[#00FF00]/10' 
                                : 'text-neutral-500 hover:text-neutral-900 hover:bg-neutral-100'
                            }`}
                          >
                            <GraduationCap className="w-3.5 h-3.5 mr-1.5" /> 
                            {tutorState[idx] ? "Ask Again" : "Tutor"}
                          </Button>
                        </div>

                        {/* Output Areas */}
                        {illustrationState[idx]?.url && (
                          <div className="mt-4 w-full rounded-2xl overflow-hidden border border-neutral-200 animate-in slide-in-from-top-2">
                            <img src={illustrationState[idx].url} alt="AI Illustration" className="w-full h-auto object-cover" />
                          </div>
                        )}

                        {mindmapState[idx]?.code && (
                          <div className={`mt-4 w-full p-6 rounded-2xl border animate-in slide-in-from-top-2 ${
                            vibe === 'bloomberg' 
                              ? 'bg-black border-[#00FF00]/30 text-[#00FF00]' 
                              : 'bg-white border-emerald-100'
                          }`}>
                            <Mermaid chart={mindmapState[idx].code} />
                          </div>
                        )}

                        {tutorState[idx] && (
                          <div className={`mt-4 w-full p-6 rounded-2xl border flex gap-4 text-left animate-in slide-in-from-top-2 ${
                            vibe === 'bloomberg' 
                              ? 'bg-black border-[#00FF00]/30 text-[#00FF00]' 
                              : 'bg-neutral-50/50 border-neutral-200'
                          }`}>
                            <div className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 shadow-sm ${
                              vibe === 'bloomberg' ? 'bg-[#00FF00]/20' : 'bg-white border border-neutral-200'
                            }`}>
                              <GraduationCap className={`w-4 h-4 ${vibe === 'bloomberg' ? 'text-[#00FF00]' : 'text-neutral-600'}`} />
                            </div>
                            <div className="flex-1 min-w-0">
                              {tutorState[idx].loading ? (
                                <div className={`flex items-center gap-3 h-8 ${vibe === 'bloomberg' ? 'text-[#00FF00]' : 'text-neutral-600'}`}>
                                  <Loader2 className="w-4 h-4 animate-spin" />
                                  <span className="text-xs font-medium tracking-wide">Tutor is analyzing...</span>
                                </div>
                              ) : (
                                <div className={`prose prose-sm max-w-none ${vibe === 'bloomberg' ? 'prose-invert prose-green' : 'prose-neutral'}`}>
                                  <ReactMarkdown>{tutorState[idx].text}</ReactMarkdown>
                                </div>
                              )}
                            </div>
                          </div>
                        )}
                      </div>

                      <div className="absolute -left-12 top-2 text-[10px] font-medium text-neutral-300 opacity-0 group-hover:opacity-100 transition-opacity">
                        §{idx + 1}
                      </div>
                    </div>
                  ))}
                </div>
              </ScrollArea>
            ) : (
              <div className="flex flex-col items-center justify-center h-full p-8">
                <div className="max-w-md w-full text-center space-y-8">
                  <div className="relative inline-block">
                    <div className="absolute -inset-4 bg-blue-100 rounded-full blur-2xl opacity-50 animate-pulse" />
                    <div className="relative bg-white p-8 rounded-3xl shadow-2xl border border-neutral-100">
                      <FileText className="w-20 h-20 text-blue-600 mx-auto" />
                    </div>
                  </div>
                  
                  <div className="space-y-3">
                    <h3 className="text-3xl font-bold tracking-tight text-neutral-900">
                      Start your analysis
                    </h3>
                    <p className="text-neutral-500 leading-relaxed">
                      Upload a document to extract insights, ask questions, and visualize complex relationships.
                    </p>
                  </div>

                  <div className="relative group">
                    <input
                      type="file"
                      onChange={handleFileUpload}
                      className="hidden"
                      id="main-upload"
                      accept=".pdf,.txt,.md"
                    />
                    <label
                      htmlFor="main-upload"
                      className="flex flex-col items-center justify-center w-full p-10 border-2 border-dashed border-neutral-200 rounded-3xl cursor-pointer bg-white hover:border-blue-400 hover:bg-blue-50/50 transition-all group-hover:shadow-xl"
                    >
                      <Upload className="w-10 h-10 text-blue-500 mb-4 group-hover:scale-110 transition-transform" />
                      <span className="text-lg font-bold text-neutral-900">
                        Drop your PDF here
                      </span>
                      <span className="text-sm text-neutral-400 mt-2">
                        or click to browse files (Max 100MB)
                      </span>
                    </label>
                  </div>

                  <div className="flex items-center justify-center gap-6 pt-4">
                    <div className="flex items-center gap-2 text-[10px] font-bold text-neutral-400 uppercase tracking-widest">
                      <Badge variant="outline" className="bg-white">PDF</Badge>
                      <Badge variant="outline" className="bg-white">TXT</Badge>
                      <Badge variant="outline" className="bg-white">MD</Badge>
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Right Side: Interaction/Graph/Missions/Flashcards */}
          {isRightPanelOpen ? (
            <div className={`w-[450px] flex flex-col shrink-0 ${
              vibe === 'bloomberg' ? 'bg-black border-l border-[#00FF00]/20' : 'bg-neutral-50 border-l border-neutral-200'
            }`}>
              <div className={`p-4 border-b shrink-0 flex items-center justify-between ${vibe === 'bloomberg' ? 'border-[#00FF00]/20' : 'border-neutral-200'}`}>
                <div className="grid grid-cols-3 gap-2 flex-1 mr-4">
                  <Button 
                    variant={activeTab === "chat" ? "default" : "outline"}
                    onClick={() => setActiveTab("chat")}
                    className={`h-10 justify-center text-[10px] font-bold uppercase tracking-wider transition-all ${
                      vibe === 'bloomberg' 
                        ? (activeTab === "chat" ? 'bg-[#00FF00] text-black border-[#00FF00]' : 'bg-transparent text-[#00FF00] border-[#00FF00]/20 hover:bg-[#00FF00]/10')
                        : (activeTab === "chat" ? 'bg-blue-600 text-white border-blue-600' : 'bg-white text-neutral-600 border-neutral-200 hover:bg-neutral-50')
                    }`}
                  >
                    <MessageSquare className="w-3 h-3 mr-1 shrink-0" />
                    Chat
                  </Button>
                  <Button 
                    variant={activeTab === "missions" ? "default" : "outline"}
                    onClick={() => setActiveTab("missions")}
                    className={`h-10 justify-center text-[10px] font-bold uppercase tracking-wider transition-all ${
                      vibe === 'bloomberg' 
                        ? (activeTab === "missions" ? 'bg-[#00FF00] text-black border-[#00FF00]' : 'bg-transparent text-[#00FF00] border-[#00FF00]/20 hover:bg-[#00FF00]/10')
                        : (activeTab === "missions" ? 'bg-blue-600 text-white border-blue-600' : 'bg-white text-neutral-600 border-neutral-200 hover:bg-neutral-50')
                    }`}
                  >
                    <Target className="w-3 h-3 mr-1 shrink-0" />
                    Missions
                  </Button>
                  <Button 
                    variant={activeTab === "flashcards" ? "default" : "outline"}
                    onClick={() => setActiveTab("flashcards")}
                    className={`h-10 justify-center text-[10px] font-bold uppercase tracking-wider transition-all ${
                      vibe === 'bloomberg' 
                        ? (activeTab === "flashcards" ? 'bg-[#00FF00] text-black border-[#00FF00]' : 'bg-transparent text-[#00FF00] border-[#00FF00]/20 hover:bg-[#00FF00]/10')
                        : (activeTab === "flashcards" ? 'bg-blue-600 text-white border-blue-600' : 'bg-white text-neutral-600 border-neutral-200 hover:bg-neutral-50')
                    }`}
                  >
                    <Brain className="w-3 h-3 mr-1 shrink-0" />
                    Cards
                  </Button>
                  <Button 
                    variant={activeTab === "wiki" ? "default" : "outline"}
                    onClick={() => setActiveTab("wiki")}
                    className={`h-10 justify-center text-[10px] font-bold uppercase tracking-wider transition-all ${
                      vibe === 'bloomberg' 
                        ? (activeTab === "wiki" ? 'bg-[#00FF00] text-black border-[#00FF00]' : 'bg-transparent text-[#00FF00] border-[#00FF00]/20 hover:bg-[#00FF00]/10')
                        : (activeTab === "wiki" ? 'bg-blue-600 text-white border-blue-600' : 'bg-white text-neutral-600 border-neutral-200 hover:bg-neutral-50')
                    }`}
                  >
                    <FileText className="w-3 h-3 mr-1 shrink-0" />
                    Wiki
                  </Button>
                  <Button 
                    variant={activeTab === "graph" ? "default" : "outline"}
                    onClick={() => setActiveTab("graph")}
                    className={`h-10 justify-center text-[10px] font-bold uppercase tracking-wider transition-all ${
                      vibe === 'bloomberg' 
                        ? (activeTab === "graph" ? 'bg-[#00FF00] text-black border-[#00FF00]' : 'bg-transparent text-[#00FF00] border-[#00FF00]/20 hover:bg-[#00FF00]/10')
                        : (activeTab === "graph" ? 'bg-blue-600 text-white border-blue-600' : 'bg-white text-neutral-600 border-neutral-200 hover:bg-neutral-50')
                    }`}
                  >
                    <Network className="w-3 h-3 mr-1 shrink-0" />
                    Tree
                  </Button>
                  <Button 
                    variant={activeTab === "simulation" ? "default" : "outline"}
                    onClick={() => setActiveTab("simulation")}
                    className={`h-10 justify-center text-[10px] font-bold uppercase tracking-wider transition-all ${
                      vibe === 'bloomberg' 
                        ? (activeTab === "simulation" ? 'bg-[#00FF00] text-black border-[#00FF00]' : 'bg-transparent text-[#00FF00] border-[#00FF00]/20 hover:bg-[#00FF00]/10')
                        : (activeTab === "simulation" ? 'bg-blue-600 text-white border-blue-600' : 'bg-white text-neutral-600 border-neutral-200 hover:bg-neutral-50')
                    }`}
                  >
                    <Terminal className="w-3 h-3 mr-1 shrink-0" />
                    Desk
                  </Button>
                  <Button 
                    onClick={() => setAppState("full_reader")}
                    variant="outline"
                    className={`h-10 justify-center text-[10px] font-bold uppercase tracking-wider transition-all ${
                      vibe === 'bloomberg' 
                        ? 'bg-transparent text-[#00FF00] border-[#00FF00]/20 hover:bg-[#00FF00]/10'
                        : 'bg-white text-neutral-600 border-neutral-200 hover:bg-neutral-50'
                    }`}
                  >
                    <BookOpen className="w-3 h-3 mr-1 shrink-0" />
                    Reader
                  </Button>
                </div>
                <Button variant="ghost" size="icon" onClick={() => setIsRightPanelOpen(false)} className={`shrink-0 ${vibe === 'bloomberg' ? 'text-[#00FF00] hover:bg-[#00FF00]/10' : 'text-neutral-500 hover:bg-neutral-200'}`}>
                  <PanelRightClose className="w-5 h-5" />
                </Button>
              </div>

            <div className="flex-1 overflow-hidden relative">
                {activeTab === "chat" && (
                  <div className="flex flex-col h-full">
                <ScrollArea className="flex-1 p-4">
                  <div className="space-y-4">
                    {messages.length === 0 && (
                      <div className="text-center py-12 text-neutral-400">
                        <MessageSquare className="w-12 h-12 mx-auto mb-4 opacity-10" />
                        <p className="text-sm">Ask questions about the document</p>
                      </div>
                    )}
                    {messages.map((msg, i) => (
                      <div
                        key={i}
                        className={`flex group relative ${msg.role === "user" ? "justify-end" : "justify-start"}`}
                      >
                        <div
                          className={`max-w-[85%] p-3 rounded-2xl text-sm ${
                            msg.role === "user"
                              ? (vibe === 'bloomberg' ? "bg-[#00FF00] text-black rounded-tr-none" : "bg-blue-600 text-white rounded-tr-none")
                              : (vibe === 'bloomberg' ? "bg-[#111111] text-[#00FF00] border border-[#00FF00]/20 rounded-tl-none" : "bg-neutral-100 text-neutral-800 rounded-tl-none")
                          }`}
                        >
                          <div className={`markdown-body prose prose-sm max-w-none ${
                            msg.role === 'user' ? 'prose-invert' : (vibe === 'bloomberg' ? 'prose-green' : '')
                          }`}>
                            <ReactMarkdown>
                              {msg.content}
                            </ReactMarkdown>
                          </div>
                        </div>
                      </div>
                    ))}
                    {loading && (
                      <div className="flex justify-start">
                        <div className={`p-3 rounded-2xl rounded-tl-none ${vibe === 'bloomberg' ? 'bg-[#111111]' : 'bg-neutral-100'}`}>
                          <Loader2 className={`w-4 h-4 animate-spin ${vibe === 'bloomberg' ? 'text-[#00FF00]' : 'text-neutral-400'}`} />
                        </div>
                      </div>
                    )}
                    <div ref={messagesEndRef} />
                  </div>
                </ScrollArea>
                <div className={`p-4 border-t ${vibe === 'bloomberg' ? 'border-[#00FF00]/20' : 'border-neutral-200'}`}>
                  <div className="flex gap-2">
                    <Input
                      placeholder="Ask a question..."
                      value={input}
                      onChange={(e) => setInput(e.target.value)}
                      onKeyDown={(e) => e.key === "Enter" && handleSendMessage()}
                      className={vibe === 'bloomberg' ? 'bg-black border-[#00FF00]/20 text-[#00FF00] placeholder:text-[#00FF00]/30' : 'bg-neutral-50 border-neutral-200'}
                    />
                    <Button 
                      onClick={handleSendMessage} 
                      disabled={loading || !text}
                      className={vibe === 'bloomberg' ? 'bg-[#00FF00] text-black hover:bg-[#00CC00]' : ''}
                    >
                      <Send className="w-4 h-4" />
                    </Button>
                  </div>
                </div>
              </div>
            )}

            {activeTab === "missions" && (
              <div className="flex flex-col h-full p-6">
                <div className="flex items-center gap-3 mb-6">
                  <Target className={vibe === 'bloomberg' ? 'text-[#00FF00]' : 'text-blue-600'} />
                  <h3 className="font-bold uppercase tracking-widest text-sm">Learning Map</h3>
                </div>
                <ScrollArea className="flex-1">
                  <div className="space-y-4 pr-4">
                    {missions.length === 0 && (
                      <div className="text-center py-12 text-neutral-400">
                        <Target className="w-12 h-12 mx-auto mb-4 opacity-10" />
                        <p className="text-sm">Upload a document to generate missions</p>
                      </div>
                    )}
                    {missions.map((mission) => (
                      <Card 
                        key={mission.id} 
                        className={`p-4 border-2 transition-all ${
                          completedMissions.has(mission.id) 
                            ? (vibe === 'bloomberg' ? 'border-[#00FF00]/40 bg-[#00FF00]/5 opacity-60' : 'border-green-100 bg-green-50/30 opacity-60')
                            : (vibe === 'bloomberg' ? 'border-[#00FF00]/10 bg-black hover:border-[#00FF00]/30' : 'border-neutral-100 hover:border-blue-200')
                        }`}
                      >
                        <div className="flex justify-between items-start mb-2">
                          <h4 className={`font-bold text-xs uppercase tracking-wider ${vibe === 'bloomberg' ? 'text-[#00FF00]' : 'text-neutral-900'}`}>
                            {mission.title}
                          </h4>
                          {completedMissions.has(mission.id) && <CheckCircle2 className="w-4 h-4 text-green-500" />}
                        </div>
                        <p className="text-xs text-neutral-500 mb-4 leading-relaxed">
                          {mission.description}
                        </p>
                        <div className={`p-3 rounded-xl mb-4 text-[10px] font-medium ${
                          vibe === 'bloomberg' ? 'bg-[#00FF00]/5 text-[#00FF00]' : 'bg-blue-50 text-blue-700'
                        }`}>
                          <span className="font-bold uppercase mr-2">Goal:</span> {mission.goal}
                        </div>
                        <Button 
                          size="sm" 
                          className={`w-full h-8 text-[10px] font-bold uppercase tracking-widest ${
                            completedMissions.has(mission.id)
                              ? 'bg-neutral-200 text-neutral-500'
                              : (vibe === 'bloomberg' ? 'bg-[#00FF00] text-black hover:bg-[#00CC00]' : 'bg-blue-600 hover:bg-blue-700')
                          }`}
                          onClick={() => handleCompleteMission(mission)}
                        >
                          {completedMissions.has(mission.id) ? "Redo Mission" : "Complete Mission"}
                        </Button>
                      </Card>
                    ))}
                  </div>
                </ScrollArea>
              </div>
            )}

            {activeTab === "flashcards" && (
              <div className="flex flex-col h-full p-6">
                <div className="flex items-center gap-3 mb-6">
                  <Brain className={vibe === 'bloomberg' ? 'text-[#00FF00]' : 'text-blue-600'} />
                  <h3 className="font-bold uppercase tracking-widest text-sm">Mnemonic Medium</h3>
                </div>
                <ScrollArea className="flex-1">
                  <div className="space-y-4 pr-4">
                    {flashcards.length === 0 && (
                      <div className="text-center py-12 text-neutral-400">
                        <Brain className="w-12 h-12 mx-auto mb-4 opacity-10" />
                        <p className="text-sm">Upload a document to generate cards</p>
                      </div>
                    )}
                    {flashcards.map((card) => (
                      <Card 
                        key={card.id} 
                        className={`p-4 border-2 ${
                          vibe === 'bloomberg' ? 'border-[#00FF00]/10 bg-black' : 'border-neutral-100'
                        }`}
                      >
                        <p className={`text-xs font-bold mb-3 ${vibe === 'bloomberg' ? 'text-white' : 'text-neutral-900'}`}>
                          {card.question}
                        </p>
                        <div className={`p-3 rounded-xl text-[10px] ${
                          vibe === 'bloomberg' ? 'bg-[#00FF00]/5 text-[#00FF00]' : 'bg-neutral-50 text-neutral-600'
                        }`}>
                          {card.answer}
                        </div>
                      </Card>
                    ))}
                  </div>
                </ScrollArea>
              </div>
            )}

            {activeTab === "simulation" && (
              <div className="flex flex-col h-full bg-neutral-900 text-white relative overflow-hidden">
                <div className="absolute inset-0 bg-[url('https://www.transparenttextures.com/patterns/cubes.png')] opacity-5 mix-blend-overlay pointer-events-none" />
                <div className="p-6 border-b border-neutral-800 bg-black/50 backdrop-blur-md relative z-10">
                  <div className="flex items-center justify-between mb-2">
                    <div className="flex items-center gap-3">
                      <div className="w-8 h-8 rounded-full bg-red-500/20 flex items-center justify-center border border-red-500/50">
                        <Terminal className="w-4 h-4 text-red-500" />
                      </div>
                      <h3 className="font-bold uppercase tracking-widest text-sm text-red-500">Governor's Desk</h3>
                    </div>
                    <Badge variant="outline" className="bg-red-500/10 text-red-400 border-red-500/30 text-[9px] uppercase tracking-widest animate-pulse">
                      Live Simulation
                    </Badge>
                  </div>
                  <p className="text-[10px] text-neutral-400 uppercase font-bold tracking-wider">Chief Economic Advisor Interface</p>
                </div>
                <ScrollArea className="flex-1 p-4 relative z-10">
                  <div className="space-y-4">
                    {simulationMessages.length === 0 && (
                      <div className="text-center py-12 text-neutral-500">
                        <Activity className="w-12 h-12 mx-auto mb-4 opacity-20 text-red-500" />
                        <p className="text-sm font-mono">"Inflation just hit 8%. Unemployment is rising. What is your directive, Governor?"</p>
                      </div>
                    )}
                    {simulationMessages.map((msg, i) => (
                      <div key={i} className={`flex ${msg.role === "user" ? "justify-end" : "justify-start"}`}>
                        <div className={`max-w-[85%] p-4 rounded-xl text-sm font-mono leading-relaxed border ${
                          msg.role === "user" 
                            ? "bg-red-900/40 text-red-100 border-red-500/30"
                            : "bg-black/60 text-green-400 border-green-500/30 shadow-[0_0_15px_rgba(34,197,94,0.1)]"
                        }`}>
                          <div className="flex items-center gap-2 mb-2 opacity-50">
                            {msg.role === "user" ? <Terminal className="w-3 h-3" /> : <Activity className="w-3 h-3" />}
                            <span className="text-[9px] uppercase tracking-widest">{msg.role === "user" ? "Your Directive" : "System Response"}</span>
                          </div>
                          <ReactMarkdown>{msg.content}</ReactMarkdown>
                        </div>
                      </div>
                    ))}
                  </div>
                </ScrollArea>
                <div className="p-4 border-t border-neutral-800 bg-black/80 relative z-10">
                  <div className="flex gap-2">
                    <Input
                      placeholder="Enter directive (e.g., 'Raise Repo Rate by 50bps')..."
                      value={simInput}
                      onChange={(e) => setSimInput(e.target.value)}
                      onKeyDown={(e) => e.key === "Enter" && handleSimulation()}
                      className="bg-neutral-900 border-neutral-700 text-white font-mono placeholder:text-neutral-600 focus-visible:ring-red-500/50"
                    />
                    <Button onClick={handleSimulation} disabled={loading} className="bg-red-600 hover:bg-red-700 text-white font-bold tracking-widest uppercase text-xs">
                      Execute
                    </Button>
                  </div>
                </div>
              </div>
            )}

            {activeTab === "wiki" && (
              <div className="flex flex-col h-full overflow-hidden">
                <div className="p-4 border-b flex items-center justify-between">
                  <h3 className="text-sm font-bold uppercase tracking-widest">Compiled Wiki</h3>
                  <Badge variant="outline">{wikiPages.length} Concepts</Badge>
                </div>
                <ScrollArea className="flex-1 p-4">
                  <div className="space-y-4">
                    {wikiPages.length === 0 && (
                      <div className="text-center py-12 text-neutral-400">
                        <FileText className="w-12 h-12 mx-auto mb-4 opacity-10" />
                        <p className="text-sm">No concepts compiled yet.</p>
                      </div>
                    )}
                    {wikiPages.map(page => (
                      <Card 
                        key={page.id}
                        className={`p-4 cursor-pointer transition-all hover:border-blue-500 ${
                          activeWikiId === page.id ? 'border-blue-500 bg-blue-50/10' : ''
                        }`}
                        onClick={() => setActiveWikiId(page.id)}
                      >
                        <div className="flex items-center justify-between mb-2">
                          <Badge className={
                            page.maturity === 'evergreen' ? 'bg-green-500' :
                            page.maturity === 'budding' ? 'bg-blue-500' : 'bg-amber-500'
                          }>
                            {page.maturity}
                          </Badge>
                          <span className="text-[10px] text-neutral-400 font-mono">{page.confidence}</span>
                        </div>
                        <h4 className="text-sm font-bold leading-tight">{page.title}</h4>
                        {activeWikiId === page.id && (
                          <div className="mt-4 pt-4 border-t text-xs leading-relaxed prose prose-sm max-w-none">
                            <ReactMarkdown>{page.content}</ReactMarkdown>
                          </div>
                        )}
                      </Card>
                    ))}
                  </div>
                </ScrollArea>
              </div>
            )}

            {activeTab === "changelog" && (
              <div className="flex flex-col h-full overflow-hidden">
                <div className="p-4 border-b flex items-center justify-between">
                  <h3 className="text-sm font-bold uppercase tracking-widest">Mind Changelog</h3>
                </div>
                <ScrollArea className="flex-1 p-4">
                  <div className="space-y-8">
                    {changelog.length === 0 && (
                      <div className="text-center py-12 text-neutral-400">
                        <Activity className="w-12 h-12 mx-auto mb-4 opacity-10" />
                        <p className="text-sm">No changes recorded yet.</p>
                      </div>
                    )}
                    {changelog.map((entry, i) => (
                      <div key={i} className="relative pl-6 border-l-2 border-neutral-100">
                        <div className="absolute -left-[9px] top-0 w-4 h-4 rounded-full bg-blue-500 border-4 border-white" />
                        <p className="text-[10px] font-bold text-neutral-400 mb-2">{new Date(entry.date).toLocaleString()}</p>
                        
                        {entry.seedlings.length > 0 && (
                          <div className="mb-4">
                            <p className="text-[10px] font-bold text-amber-600 uppercase mb-1">🌱 New Seedlings</p>
                            <ul className="space-y-1">
                              {entry.seedlings.map((s, j) => <li key={j} className="text-xs font-medium">• {s}</li>)}
                            </ul>
                          </div>
                        )}
                        
                        {entry.updated.length > 0 && (
                          <div className="mb-4">
                            <p className="text-[10px] font-bold text-blue-600 uppercase mb-1">🌿 Updated</p>
                            <ul className="space-y-1">
                              {entry.updated.map((s, j) => <li key={j} className="text-xs font-medium">• {s}</li>)}
                            </ul>
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                </ScrollArea>
              </div>
            )}

            {activeTab === "graph" && (
              <div ref={containerRef} className="flex-1 relative bg-[#0a0a0a] overflow-hidden min-h-[400px]">
                {graphData.nodes.length > 0 ? (
                  <>
                    <div className="absolute top-6 left-6 z-10 space-y-3 pointer-events-none">
                      <div className="pointer-events-auto space-y-3">
                        <Badge className="bg-blue-600 text-white border-none px-3 py-1 text-[10px] font-bold uppercase tracking-widest shadow-lg shadow-blue-900/20">
                          Skill Tree Progression
                        </Badge>
                        
                        <div className="flex flex-col gap-2 bg-black/40 backdrop-blur-xl p-4 rounded-2xl border border-white/10 shadow-2xl w-64">
                          <div className="flex items-center justify-between mb-2">
                            <label className="text-[9px] font-bold text-white/40 uppercase tracking-widest">Color Mode</label>
                            <div className="flex gap-1">
                              <Button 
                                size="sm" 
                                variant={colorMode === 'type' ? 'default' : 'ghost'}
                                className="h-5 px-2 text-[8px] font-bold uppercase"
                                onClick={() => setColorMode('type')}
                              >Type</Button>
                              <Button 
                                size="sm" 
                                variant={colorMode === 'maturity' ? 'default' : 'ghost'}
                                className="h-5 px-2 text-[8px] font-bold uppercase"
                                onClick={() => setColorMode('maturity')}
                              >Maturity</Button>
                            </div>
                          </div>

                          <label className="text-[9px] font-bold text-white/40 uppercase tracking-widest flex justify-between">
                            Cascade Depth <span>{cascadeDepth} hops</span>
                          </label>
                          <input 
                            type="range" 
                            min="1" 
                            max="5" 
                            value={cascadeDepth}
                            className="w-full accent-blue-500 h-1 bg-white/10 rounded-lg appearance-none cursor-pointer"
                            onChange={e => setCascadeDepth(Number(e.target.value))}
                          />
                          
                          <div className="pt-2 space-y-1.5">
                            <label className="text-[9px] font-bold text-white/40 uppercase tracking-widest">Legend</label>
                            <div className="grid grid-cols-2 gap-x-4 gap-y-1.5">
                              {colorMode === 'type' ? (
                                Object.entries(TYPE_COLORS).map(([type, color]) => (
                                  <div key={type} className="flex items-center gap-2">
                                    <div className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: color }} />
                                    <span className="text-[9px] text-white/60 capitalize">{type}</span>
                                  </div>
                                ))
                              ) : (
                                <>
                                  <div className="flex items-center gap-2">
                                    <div className="w-1.5 h-1.5 rounded-full bg-amber-500" />
                                    <span className="text-[9px] text-white/60">Seedling</span>
                                  </div>
                                  <div className="flex items-center gap-2">
                                    <div className="w-1.5 h-1.5 rounded-full bg-blue-500" />
                                    <span className="text-[9px] text-white/60">Budding</span>
                                  </div>
                                  <div className="flex items-center gap-2">
                                    <div className="w-1.5 h-1.5 rounded-full bg-green-500" />
                                    <span className="text-[9px] text-white/60">Evergreen</span>
                                  </div>
                                </>
                              )}
                            </div>
                          </div>
                        </div>

                        <div className="flex gap-2">
                          <Button 
                            variant="outline" 
                            size="sm" 
                            className="bg-black/40 text-white border-white/10 backdrop-blur-md hover:bg-white/10 h-8 text-[10px] font-bold uppercase tracking-wider pointer-events-auto"
                            onClick={() => graphRef.current?.zoomToFit(400)}
                          >
                            Recenter
                          </Button>
                          <Button 
                            variant="outline" 
                            size="sm" 
                            className="bg-black/40 text-white border-white/10 backdrop-blur-md hover:bg-white/10 h-8 text-[10px] font-bold uppercase tracking-wider pointer-events-auto"
                            onClick={() => {
                              const canvas = document.querySelector('canvas');
                              if (canvas) {
                                const url = canvas.toDataURL('image/png');
                                const a = document.createElement('a');
                                a.href = url;
                                a.download = 'knowledge-graph.png';
                                a.click();
                              }
                            }}
                          >
                            Export
                          </Button>
                        </div>
                      </div>
                      
                      <p className="text-[10px] text-white/30 max-w-[200px] font-medium leading-relaxed">
                        Click a node to reveal its causal chain. Drag to reorganize.
                      </p>
                    </div>

                    <ForceGraph2D
                      ref={graphRef}
                      graphData={sanitizedGraphData}
                      backgroundColor="#0a0a0a"
                      nodeLabel={(node: any) => `${node.label}\nType: ${node.type}\n${node.description || ''}`}
                      nodeVal={(node: any) => node.val || 5}
                      
                      // Edge rendering
                      linkColor={(link: any) => {
                        const isHighlighted = highlightedLinks.has(link);
                        const isHovered = hoverNode && (link.source.id === hoverNode || link.target.id === hoverNode);
                        if (isHighlighted || isHovered) return RELATION_COLORS[link.type || link.relation] || '#ffffff';
                        return 'rgba(255, 255, 255, 0.05)';
                      }}
                      linkWidth={(link: any) => (highlightedLinks.has(link) || (hoverNode && (link.source.id === hoverNode || link.target.id === hoverNode))) ? 3 : 1}
                      linkDirectionalArrowLength={4}
                      linkDirectionalArrowRelPos={0.9}
                      linkDirectionalParticles={(link: any) => (highlightedLinks.has(link) || (hoverNode && (link.source.id === hoverNode || link.target.id === hoverNode))) ? 4 : 0}
                      linkDirectionalParticleSpeed={0.005}
                      linkDirectionalParticleWidth={3}

                      nodeCanvasObject={(node: any, ctx, globalScale) => {
                        if (node.x === undefined || node.y === undefined) return;
                        const label = node.label;
                        const fontSize = 14 / globalScale;
                        ctx.font = `${fontSize}px Inter`;
                        const textWidth = ctx.measureText(label).width;
                        const padding = 6 / globalScale;
                        const bckgDimensions = [textWidth + padding * 2, fontSize + padding * 2];

                        const isHighlighted = highlightedNodes.has(node.id);
                        const isHovered = hoverNode === node.id;
                        const isNeighbor = hoverNode && graphData.links.some(l => 
                          (l.source?.id === hoverNode && l.target?.id === node.id) || 
                          (l.target?.id === hoverNode && l.source?.id === node.id) ||
                          (l.source === hoverNode && l.target === node.id) ||
                          (l.target === hoverNode && l.source === node.id)
                        );
                        
                        const nodeColor = colorMode === 'maturity' ? (
                          node.maturity === 'evergreen' ? '#22c55e' :
                          node.maturity === 'budding' ? '#3b82f6' : '#fbbf24'
                        ) : (node.color || '#6366f1');

                        const opacity = (isHighlighted || isHovered || isNeighbor || !hoverNode) ? 1 : 0.15;
                        ctx.globalAlpha = opacity;

                        // Glow effect for highlighted/hovered nodes
                        if (isHighlighted || isHovered) {
                          ctx.shadowColor = nodeColor;
                          ctx.shadowBlur = 15 / globalScale;
                        }

                        // Node Circle
                        ctx.beginPath();
                        ctx.arc(node.x, node.y, (node.val || 5) / globalScale + 2, 0, 2 * Math.PI);
                        ctx.fillStyle = nodeColor;
                        ctx.fill();
                        
                        if (isHighlighted || isHovered) {
                          ctx.strokeStyle = '#ffffff';
                          ctx.lineWidth = 3 / globalScale;
                          ctx.stroke();
                        }
                        
                        ctx.shadowBlur = 0; // Reset shadow

                        // Label Background
                        ctx.fillStyle = nodeColor;
                        ctx.globalAlpha = (isHighlighted || isHovered) ? 0.95 : (opacity * 0.7);
                        ctx.beginPath();
                        const x = node.x - bckgDimensions[0] / 2;
                        const y = node.y + (node.val || 5) + padding;
                        const w = bckgDimensions[0];
                        const h = bckgDimensions[1];
                        const r = 6 / globalScale;
                        
                        if (ctx.roundRect) {
                          ctx.roundRect(x, y, w, h, r);
                        } else {
                          // Fallback for older browsers
                          ctx.moveTo(x + r, y);
                          ctx.lineTo(x + w - r, y);
                          ctx.quadraticCurveTo(x + w, y, x + w, y + r);
                          ctx.lineTo(x + w, y + h - r);
                          ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
                          ctx.lineTo(x + r, y + h);
                          ctx.quadraticCurveTo(x, y + h, x, y + h - r);
                          ctx.lineTo(x, y + r);
                          ctx.quadraticCurveTo(x, y, x + r, y);
                        }
                        ctx.fill();
                        ctx.globalAlpha = 1;

                        // Label Text
                        ctx.fillStyle = '#ffffff';
                        ctx.textAlign = 'center';
                        ctx.textBaseline = 'middle';
                        ctx.font = `bold ${fontSize}px Inter`;
                        ctx.fillText(label, node.x, node.y + (node.val || 5) + padding + bckgDimensions[1] / 2);
                        
                        ctx.globalAlpha = 1;
                      }}
                      onNodeClick={handleNodeClick}
                      onNodeHover={(node: any) => setHoverNode(node ? node.id : null)}
                      width={graphDimensions.width || 400}
                      height={graphDimensions.height || 600}
                      cooldownTicks={100}
                    />

                    {cascadeTree && (
                      <div className="absolute top-6 right-6 z-20 w-80 bg-black/80 backdrop-blur-2xl border border-white/10 rounded-3xl shadow-2xl flex flex-col max-h-[80%]">
                        <div className="p-4 border-b border-white/10 flex items-center justify-between">
                          <div className="flex items-center gap-2">
                            <Zap className="w-4 h-4 text-blue-500" />
                            <h4 className="text-[10px] font-bold uppercase tracking-widest text-white">Consequence Cascade</h4>
                          </div>
                          <Button 
                            variant="ghost" 
                            size="icon" 
                            className="h-6 w-6 rounded-full hover:bg-white/10"
                            onClick={() => setCascadeTree(null)}
                          >
                            <Trash2 className="w-3 h-3 text-white/40" />
                          </Button>
                        </div>
                        <ScrollArea className="flex-1 p-4">
                          <div className="space-y-2">
                            <div className="mb-4">
                              <Badge className="bg-blue-500/20 text-blue-400 border-blue-500/30 mb-2">Root Claim</Badge>
                              <p className="text-sm font-bold text-white leading-tight">{cascadeTree.label}</p>
                            </div>
                            <div className="space-y-1">
                              {cascadeTree.children.length > 0 ? (
                                cascadeTree.children.map((child: any, i: number) => (
                                  <CascadeNode key={i} node={child} />
                                ))
                              ) : (
                                <p className="text-[10px] text-white/30 italic">No downstream effects detected.</p>
                              )}
                            </div>
                          </div>
                        </ScrollArea>
                      </div>
                    )}
                  </>
                ) : (
                  <div className="flex flex-col items-center justify-center h-full p-12 text-center space-y-6">
                    <div className="w-20 h-20 rounded-full bg-white/5 flex items-center justify-center border border-white/10">
                      <Network className="w-10 h-10 text-white/20" />
                    </div>
                    <div className="space-y-2">
                      <h4 className="text-white font-bold">No Graph Generated</h4>
                      <p className="text-white/40 text-xs max-w-[200px] mx-auto">
                        Upload a document to automatically extract and visualize its knowledge structure.
                      </p>
                      <Button 
                        variant="outline" 
                        size="sm" 
                        className="mt-4 bg-white/5 border-white/10 text-white hover:bg-white/10"
                        onClick={loadSampleData}
                      >
                        Load Sample Graph
                      </Button>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      ) : null}
          
          {!isRightPanelOpen && (
            <Button
              variant="outline"
              size="icon"
              className="absolute top-4 right-4 z-50 rounded-full shadow-md bg-white hover:bg-neutral-100"
              onClick={() => setIsRightPanelOpen(true)}
            >
              <PanelRightOpen className="w-5 h-5 text-neutral-600" />
            </Button>
          )}
        </main>
      </div>
      {/* Gym Mode Audio Player */}
      {isPlayingAudio && (
        <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-[90] bg-black border border-neutral-800 rounded-full shadow-2xl p-2 flex items-center gap-4 animate-in slide-in-from-bottom-10">
          <div className="w-10 h-10 rounded-full bg-blue-600 flex items-center justify-center shrink-0">
            <Volume2 className="w-5 h-5 text-white animate-pulse" />
          </div>
          <div className="flex flex-col pr-6">
            <span className="text-xs font-bold text-white">The Repo Rate Thriller</span>
            <span className="text-[10px] text-neutral-400">Gym Mode • Episode 4</span>
          </div>
          <Button variant="ghost" size="icon" className="text-neutral-400 hover:text-white shrink-0 mr-2" onClick={() => setIsPlayingAudio(false)}>
            <PauseCircle className="w-5 h-5" />
          </Button>
        </div>
      )}

      {/* Full Reader View */}
      {appState === "full_reader" && (
        <div className="fixed inset-0 z-[120] bg-white flex flex-col animate-in fade-in duration-300">
          <header className="h-16 border-b flex items-center justify-between px-8 shrink-0 bg-white sticky top-0 z-10">
            <div className="flex items-center gap-4">
              <Button variant="ghost" size="icon" onClick={() => setAppState("workspace")} className="rounded-full">
                <ChevronLeft className="w-5 h-5" />
              </Button>
              <div className="flex flex-col">
                <h2 className="font-bold text-neutral-900 leading-none">Original Document Reader</h2>
                <p className="text-[10px] text-neutral-400 font-bold uppercase tracking-widest mt-1">
                  {text.length.toLocaleString()} Characters • {chunks.length} AI Chunks
                </p>
              </div>
            </div>
            <div className="flex items-center gap-3">
              <Button variant="outline" size="sm" className="rounded-full" onClick={() => window.print()}>
                <FileText className="w-4 h-4 mr-2" /> Print / Save PDF
              </Button>
              <Button variant="ghost" size="icon" onClick={() => setAppState("workspace")} className="rounded-full">
                <X className="w-5 h-5" />
              </Button>
            </div>
          </header>
          <div className="flex-1 overflow-y-auto bg-neutral-50/50 scroll-smooth">
            <div className="max-w-4xl mx-auto py-16 px-8">
              <Card className="p-12 shadow-sm border-neutral-200 rounded-[2rem] bg-white">
                <div className="prose prose-lg max-w-none prose-neutral font-serif leading-relaxed whitespace-pre-wrap break-words overflow-wrap-anywhere">
                  {text || "No document content available."}
                </div>
              </Card>
              <div className="mt-12 text-center text-neutral-400 text-sm font-medium pb-24">
                End of Document
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Deep Dive Modal */}
      {activeDeepDive && (
        <div className="fixed inset-0 z-[110] bg-black/40 backdrop-blur-sm flex items-center justify-center p-4 animate-in fade-in duration-300" onClick={() => setActiveDeepDive(null)}>
          <div className="max-w-lg w-full bg-white rounded-3xl shadow-2xl overflow-hidden animate-in zoom-in-95 duration-300" onClick={e => e.stopPropagation()}>
            <div className="p-6 border-b border-neutral-100 flex items-center justify-between bg-blue-50/50">
              <div className="flex items-center gap-3">
                <div className="w-8 h-8 rounded-full bg-blue-100 flex items-center justify-center text-blue-600">
                  <Search className="w-4 h-4" />
                </div>
                <h3 className="font-bold text-lg text-neutral-900 capitalize">{activeDeepDive.term}</h3>
              </div>
              <Button variant="ghost" size="icon" className="text-neutral-400 hover:text-neutral-900" onClick={() => setActiveDeepDive(null)}>
                <X className="w-5 h-5" />
              </Button>
            </div>
            <div className="p-8">
              {activeDeepDive.loading ? (
                <div className="flex flex-col items-center justify-center py-8 space-y-4">
                  <Loader2 className="w-8 h-8 text-blue-500 animate-spin" />
                  <p className="text-sm text-neutral-500 font-medium animate-pulse">Falling down the rabbit hole...</p>
                </div>
              ) : (
                <div className="prose prose-lg prose-neutral font-serif leading-relaxed">
                  <ReactMarkdown>{activeDeepDive.content}</ReactMarkdown>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Reward Modal */}
      {activeReward && (
        <div className="fixed inset-0 z-[110] bg-black/40 backdrop-blur-sm flex items-center justify-center p-4 animate-in fade-in duration-300" onClick={() => setActiveReward(null)}>
          <div className="max-w-lg w-full bg-white rounded-3xl shadow-2xl overflow-hidden animate-in zoom-in-95 duration-300" onClick={e => e.stopPropagation()}>
            <div className="p-6 border-b border-neutral-100 flex items-center justify-between bg-amber-50/50">
              <div className="flex items-center gap-3">
                <div className="w-8 h-8 rounded-full bg-amber-100 flex items-center justify-center text-amber-600">
                  <Target className="w-4 h-4" />
                </div>
                <h3 className="font-bold text-lg text-neutral-900">Mission Reward</h3>
              </div>
              <Button variant="ghost" size="icon" className="text-neutral-400 hover:text-neutral-900" onClick={() => setActiveReward(null)}>
                <X className="w-5 h-5" />
              </Button>
            </div>
            <div className="p-8">
              {activeReward.loading ? (
                <div className="flex flex-col items-center justify-center py-8 space-y-4">
                  <Loader2 className="w-8 h-8 text-amber-500 animate-spin" />
                  <p className="text-sm text-neutral-500 font-medium animate-pulse">Unlocking secret lore...</p>
                </div>
              ) : (
                <div className="space-y-6">
                  <h4 className="text-xl font-bold text-neutral-900">{activeReward.title}</h4>
                  <div className="prose prose-lg prose-neutral font-serif leading-relaxed">
                    <ReactMarkdown>{activeReward.content}</ReactMarkdown>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* 11:59 PM Exhaustion Protocol Modal */}
      {showExhaustionProtocol && (
        <div className="fixed inset-0 z-[100] bg-black/95 backdrop-blur-xl flex items-center justify-center p-4 animate-in fade-in duration-500">
          <div className="max-w-md w-full text-center space-y-8">
            <div className="w-20 h-20 mx-auto bg-red-500/10 rounded-full flex items-center justify-center border border-red-500/30 animate-pulse">
              <BatteryLow className="w-10 h-10 text-red-500" />
            </div>
            <div className="space-y-4">
              <h2 className="text-3xl font-bold text-white tracking-tight">11:59 PM Protocol</h2>
              <p className="text-neutral-400 text-sm leading-relaxed">
                You're exhausted. You worked all day, hit the gym, and your brain is fried. That's okay. 
                <br/><br/>
                Don't study. Just read this one story. If you read it, you keep your streak.
              </p>
            </div>
            
            <div className="bg-neutral-900 border border-neutral-800 p-6 rounded-2xl text-left shadow-2xl relative overflow-hidden">
              <div className="absolute top-0 left-0 w-1 h-full bg-red-500" />
              <p className="text-neutral-300 text-sm leading-loose italic">
                "In 1991, India had only enough foreign exchange reserves to cover three weeks of imports. The RBI had to physically airlift 47 tons of gold to the Bank of England to secure a loan. This was the ultimate liquidity crisis—when a nation literally pawns its family jewels to survive."
              </p>
            </div>

            <div className="space-y-3">
              <Button 
                className="w-full h-14 text-lg font-bold bg-white text-black hover:bg-neutral-200 rounded-xl"
                onClick={() => {
                  toast.success("Streak saved. Go to sleep.");
                  setShowExhaustionProtocol(false);
                }}
              >
                I read it. Save my streak.
              </Button>
              <Button 
                variant="ghost" 
                className="w-full text-neutral-500 hover:text-white"
                onClick={() => setShowExhaustionProtocol(false)}
              >
                Cancel
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
