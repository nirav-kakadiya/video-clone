import React, { useState, useRef, useEffect } from "react";
import { createRoot } from "react-dom/client";
import { GoogleGenAI } from "@google/genai";

// --- Types ---

interface Message {
  role: "user" | "model";
  content: string;
}

interface WorkflowData {
  yaml: string;
  humanReadable: string;
  analysis: string;
}

// --- Icons ---

const Icons = {
  Send: () => (
    <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="m22 2-7 20-4-9-9-4Z"/><path d="M22 2 11 13"/></svg>
  ),
  Paperclip: () => (
    <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="m21.44 11.05-9.19 9.19a6 6 0 0 1-8.49-8.49l8.57-8.57A4 4 0 1 1 18.1 8.84l-8.59 8.57a2 2 0 0 1-2.83-2.83l8.49-8.48"/></svg>
  ),
  FileVideo: () => (
    <svg className="w-6 h-6" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M4 22h14a2 2 0 0 0 2-2V7l-5-5H6a2 2 0 0 0-2 2v4"/><path d="M14 2v4a2 2 0 0 0 2 2h4"/><rect x="2" y="13" width="8" height="6" rx="1"/></svg>
  ),
  Bot: () => (
    <svg className="w-6 h-6" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 8V4H8"/><rect width="16" height="12" x="4" y="8" rx="2"/><path d="M2 14h2"/><path d="M20 14h2"/><path d="M15 13v2"/><path d="M9 13v2"/></svg>
  ),
  User: () => (
    <svg className="w-6 h-6" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>
  ),
  Copy: () => (
    <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect width="14" height="14" x="8" y="8" rx="2" ry="2"/><path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2"/></svg>
  ),
  Check: () => (
    <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M20 6 9 17l-5-5"/></svg>
  ),
  X: () => (
    <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M18 6 6 18"/><path d="m6 6 12 12"/></svg>
  ),
  Sparkles: () => (
    <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="m12 3-1.912 5.813a2 2 0 0 1-1.275 1.275L3 12l5.813 1.912a2 2 0 0 1 1.275 1.275L12 21l1.912-5.813a2 2 0 0 1 1.275-1.275L21 12l-5.813-1.912a2 2 0 0 1-1.275-1.275L12 3Z"/></svg>
  ),
  ChevronRight: () => (
    <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="m9 18 6-6-6-6"/></svg>
  )
};

// --- Constants ---

const FAL_TOOLS_CONTEXT = `
AVAILABLE TOOLS (Simulated Fal.ai MCP):
- fal-ai/flux/dev: Text-to-Image, state-of-the-art photorealism, excellent prompt adherence. Good for keyframes.
- fal-ai/flux/schnell: Fast Text-to-Image, good for drafting.
- fal-ai/kling-video/v1.5/pro: Image-to-Video & Text-to-Video. 5s/10s duration. Excellent physics and motion.
- fal-ai/luma-dream-machine: Text-to-Video & Image-to-Video. Good for cinematic shots.
- fal-ai/runway-gen3-alpha-turbo: Fast video generation, good consistency.
- fal-ai/stable-audio: Text-to-Audio (Music/SFX).
- fal-ai/f5-tts: Text-to-Speech, emotive.
- fal-ai/creative-upscaler: 2x/4x upscaling with detail hallucination.
- fal-ai/recraft-v3: Vector and raster illustration generation.
`;

const SYSTEM_INSTRUCTION = `
You are an agentic AI system designer. Your task is to generate a “video understanding → video cloning workflow” plan.
You do not create the final video itself. You produce an executable, tool-aware workflow specification that a separate runner could follow.

${FAL_TOOLS_CONTEXT}

### GOAL
Given an input video (analyzed from visual input) and user instructions:
1. Analyze the video into scenes/shots (Time, Type, Subject, Action, Lighting, Style).
2. Create a structured YAML workflow to recreate it using the available tools.
3. Provide a human-readable explanation.

### PROCESS
1. **Video Analysis**: detailed breakdown of what is happening visually.
2. **Tool Selection**: Use the provided tool list. If a capability is missing, propose a workaround.
3. **Workflow Spec**: Output valid YAML.
4. **Human Plan**: Explain the strategy.

### OUTPUT FORMAT
You must respond in a structured markdown format with these specific sections:

## ANALYSIS
[Scene breakdown and visual analysis here]

## WORKFLOW_YAML
\`\`\`yaml
[The detailed YAML workflow here]
\`\`\`

## PLAN
[Human readable plan here]

## CLARIFICATIONS
[Optional clarification questions]

### RULES
- Be specific with prompts.
- Prefer "Image-to-Video" (Flux -> Kling) workflows for control over pure Text-to-Video.
- If the user asks to modify the plan, output the *updated* full plan or specific diffs.
- Do not refuse requests for "cloning" unless it violates safety/copyright of specific real people/IP. If generic, proceed.
`;

// --- Helper Functions ---

const fileToGenerativePart = async (file: File): Promise<{ inlineData: { data: string; mimeType: string } }> => {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      const base64String = reader.result as string;
      const base64Data = base64String.split(",")[1];
      resolve({
        inlineData: {
          data: base64Data,
          mimeType: file.type,
        },
      });
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
};

// --- Components ---

const ChatMessageBubble: React.FC<{ msg: Message }> = ({ msg }) => {
  const isUser = msg.role === "user";
  return (
    <div className={`flex w-full mb-6 ${isUser ? "justify-end" : "justify-start"} animate-fade-in`}>
      <div className={`flex max-w-[85%] md:max-w-[75%] gap-3 ${isUser ? "flex-row-reverse" : "flex-row"}`}>
        <div className={`flex-shrink-0 w-8 h-8 rounded-full flex items-center justify-center border ${
          isUser 
            ? "bg-blue-600 border-blue-500 text-white" 
            : "bg-slate-800 border-slate-700 text-slate-300"
        }`}>
          {isUser ? <Icons.User /> : <Icons.Bot />}
        </div>
        <div className={`flex flex-col ${isUser ? "items-end" : "items-start"}`}>
          <div className={`px-4 py-3 rounded-2xl text-sm leading-relaxed shadow-md ${
            isUser 
              ? "bg-blue-600 text-white rounded-tr-none" 
              : "bg-slate-800 text-slate-200 border border-slate-700 rounded-tl-none"
          }`}>
            <div className="whitespace-pre-wrap">{msg.content}</div>
          </div>
        </div>
      </div>
    </div>
  );
};

const PlanViewer = ({ data }: { data: WorkflowData }) => {
  const [activeTab, setActiveTab] = useState<"analysis" | "plan" | "yaml">("plan");
  const [copied, setCopied] = useState(false);

  const handleCopy = () => {
    navigator.clipboard.writeText(data.yaml);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="flex flex-col h-full bg-slate-900/50 backdrop-blur-xl rounded-2xl border border-slate-800 overflow-hidden shadow-2xl transition-all duration-500 animate-slide-up">
      {/* Header Tabs */}
      <div className="flex items-center justify-between border-b border-slate-800 bg-slate-900/80 px-2 pt-2">
        <div className="flex gap-1">
          {[
            { id: "plan", label: "Strategy" },
            { id: "yaml", label: "Workflow Specs" },
            { id: "analysis", label: "Analysis" }
          ].map((tab) => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id as any)}
              className={`px-4 py-3 text-sm font-medium rounded-t-lg transition-all border-t border-x ${
                activeTab === tab.id
                  ? "bg-slate-950 text-blue-400 border-slate-800 border-b-slate-950 translate-y-[1px] shadow-[0_-4px_6px_-1px_rgba(0,0,0,0.1)]"
                  : "bg-transparent text-slate-500 border-transparent hover:text-slate-300 hover:bg-slate-800/30"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
        
        {activeTab === "yaml" && (
          <button 
            onClick={handleCopy}
            className="flex items-center gap-2 px-3 py-1.5 mb-2 mr-2 text-xs font-medium text-slate-400 hover:text-white bg-slate-800 hover:bg-slate-700 rounded-md transition-colors border border-slate-700"
          >
            {copied ? <Icons.Check /> : <Icons.Copy />}
            {copied ? "Copied" : "Copy"}
          </button>
        )}
      </div>

      {/* Content Area */}
      <div className="flex-1 overflow-auto bg-slate-950 p-6 relative custom-scrollbar">
        {activeTab === "analysis" && (
          <div className="max-w-3xl mx-auto animate-fade-in">
             <div className="flex items-center gap-2 mb-6 text-slate-200">
                <span className="p-1.5 bg-purple-500/10 text-purple-400 rounded-md border border-purple-500/20"><Icons.Sparkles /></span>
                <h3 className="text-lg font-semibold">Visual Breakdown</h3>
             </div>
             <div className="prose prose-invert prose-sm max-w-none text-slate-300 leading-7">
               {data.analysis ? data.analysis.split('\n').map((line, i) => <p key={i}>{line}</p>) : <p className="italic text-slate-500">Analysis pending...</p>}
             </div>
          </div>
        )}
        
        {activeTab === "yaml" && (
          <div className="relative font-mono text-sm leading-6 animate-fade-in">
             <div className="absolute top-0 left-0 w-8 h-full border-r border-slate-800 bg-slate-900/30 text-slate-600 text-right pr-2 select-none">
                {data.yaml.split('\n').map((_, i) => <div key={i}>{i+1}</div>)}
             </div>
             <pre className="pl-12 text-slate-300">
              {data.yaml.split('\n').map((line, i) => {
                // Basic syntax highlighting simulation
                const isKey = /^[a-zA-Z0-9_-]+:/.test(line.trim());
                const isComment = line.trim().startsWith('#');
                
                if (isComment) return <div key={i} className="text-slate-500">{line}</div>;
                if (isKey) {
                  const [key, ...rest] = line.split(':');
                  return (
                    <div key={i}>
                      <span className="text-blue-400">{key}:</span>
                      <span className="text-emerald-300">{rest.join(':')}</span>
                    </div>
                  );
                }
                return <div key={i} className="text-slate-300">{line}</div>;
              })}
             </pre>
             {!data.yaml && <span className="text-slate-600 italic pl-12">No YAML generated.</span>}
          </div>
        )}

        {activeTab === "plan" && (
          <div className="max-w-3xl mx-auto animate-fade-in">
            <div className="flex items-center gap-2 mb-6 text-slate-200">
               <span className="p-1.5 bg-emerald-500/10 text-emerald-400 rounded-md border border-emerald-500/20"><Icons.Check /></span>
               <h3 className="text-lg font-semibold">Execution Strategy</h3>
            </div>
            <div className="prose prose-invert prose-slate max-w-none text-slate-300 leading-7 whitespace-pre-wrap">
              {data.humanReadable || <span className="italic text-slate-500">Plan pending...</span>}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

// --- Main App ---

const App = () => {
  const [file, setFile] = useState<File | null>(null);
  const [prompt, setPrompt] = useState("");
  const [isProcessing, setIsProcessing] = useState(false);
  const [messages, setMessages] = useState<Message[]>([
    { role: "model", content: "Welcome. Upload a video to begin analysis and workflow generation." }
  ]);
  const [currentPlan, setCurrentPlan] = useState<WorkflowData | null>(null);
  const chatEndRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });

  // Auto-scroll
  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, isProcessing]);

  const parseResponse = (text: string): WorkflowData => {
    const analysisMatch = text.match(/## ANALYSIS([\s\S]*?)(?=## WORKFLOW_YAML|$)/);
    const yamlMatch = text.match(/## WORKFLOW_YAML[\s\n]*```(?:yaml)?([\s\S]*?)```/);
    const planMatch = text.match(/## PLAN([\s\S]*?)(?=## CLARIFICATIONS|$)/);

    return {
      analysis: analysisMatch ? analysisMatch[1].trim() : "",
      yaml: yamlMatch ? yamlMatch[1].trim() : "",
      humanReadable: planMatch ? planMatch[1].trim() : text,
    };
  };

  const handleSend = async () => {
    if ((!prompt && !file) || isProcessing) return;

    const currentContent = prompt || (file ? `Analyze this video (${file.name}) and create a detailed reconstruction workflow.` : "");
    const newMessages = [...messages, { role: "user" as const, content: prompt || "Generate workflow for uploaded video." }];
    
    setMessages(newMessages);
    setIsProcessing(true);
    setPrompt("");

    try {
      let responseText = "";
      const modelName = "gemini-3-flash-preview";

      if (file && messages.length <= 1) {
        // First turn with file
        const filePart = await fileToGenerativePart(file);
        const result = await ai.models.generateContent({
          model: modelName,
          config: { systemInstruction: SYSTEM_INSTRUCTION },
          contents: [{ role: "user", parts: [filePart, { text: currentContent }] }],
        });
        responseText = result.text || "";
      } else {
        // Chat mode
        const history = messages.map(m => ({
          role: m.role as "user" | "model",
          parts: [{ text: m.content }],
        }));
        const chat = ai.chats.create({
          model: modelName,
          config: { systemInstruction: SYSTEM_INSTRUCTION },
          history: history,
        });
        const result = await chat.sendMessage({ message: currentContent });
        responseText = result.text || "";
      }

      const parsedPlan = parseResponse(responseText);
      
      if (parsedPlan.yaml || parsedPlan.analysis) {
        setCurrentPlan(parsedPlan);
        setMessages(prev => [...prev, { role: "model", content: "Analysis complete. I've constructed a workflow plan based on the visual properties." }]);
      } else {
         setMessages(prev => [...prev, { role: "model", content: responseText }]);
      }

    } catch (error) {
      console.error(error);
      setMessages(prev => [...prev, { role: "model", content: "I encountered an error processing that request. Please try again." }]);
    } finally {
      setIsProcessing(false);
    }
  };

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      setFile(e.target.files[0]);
    }
  };

  return (
    <div className="flex h-screen w-full bg-slate-950 text-slate-50 font-sans overflow-hidden selection:bg-blue-500/30">
      
      {/* Sidebar: Chat Interface */}
      <div className="w-[400px] flex flex-col border-r border-slate-800 bg-slate-900/50 backdrop-blur-sm relative z-20 flex-shrink-0">
        
        {/* Header */}
        <div className="h-16 flex items-center px-6 border-b border-slate-800 bg-slate-900/80 backdrop-blur-md">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-lg bg-gradient-to-tr from-blue-600 to-indigo-600 flex items-center justify-center shadow-lg shadow-blue-900/20">
              <Icons.Sparkles />
            </div>
            <div>
              <h1 className="font-bold text-sm tracking-wide text-slate-100">Workflow Agent</h1>
              <p className="text-[10px] font-medium text-slate-500 uppercase tracking-wider">Video Cloning</p>
            </div>
          </div>
        </div>

        {/* Chat Area */}
        <div className="flex-1 overflow-y-auto p-4 custom-scrollbar">
          {messages.map((msg, idx) => (
            <ChatMessageBubble key={idx} msg={msg} />
          ))}
          
          {isProcessing && (
            <div className="flex justify-start mb-6 animate-fade-in">
              <div className="bg-slate-800/50 border border-slate-700/50 rounded-2xl rounded-tl-none p-4 flex items-center gap-2">
                <div className="flex space-x-1">
                  <div className="w-2 h-2 bg-slate-500 rounded-full animate-bounce [animation-delay:-0.3s]"></div>
                  <div className="w-2 h-2 bg-slate-500 rounded-full animate-bounce [animation-delay:-0.15s]"></div>
                  <div className="w-2 h-2 bg-slate-500 rounded-full animate-bounce"></div>
                </div>
                <span className="text-xs text-slate-500 font-medium ml-2">Thinking...</span>
              </div>
            </div>
          )}
          <div ref={chatEndRef} />
        </div>

        {/* Input Area */}
        <div className="p-4 border-t border-slate-800 bg-slate-900/80 backdrop-blur-md">
          
          {/* File Preview */}
          {file && (
             <div className="mb-3 flex items-center justify-between p-2.5 bg-slate-800/80 rounded-lg border border-slate-700 animate-slide-up">
                <div className="flex items-center gap-3 overflow-hidden">
                   <div className="p-2 bg-blue-500/10 text-blue-400 rounded-md">
                      <Icons.FileVideo />
                   </div>
                   <div className="min-w-0">
                      <p className="text-sm font-medium text-slate-200 truncate">{file.name}</p>
                      <p className="text-xs text-slate-500">{(file.size / 1024 / 1024).toFixed(1)} MB</p>
                   </div>
                </div>
                <button 
                  onClick={() => setFile(null)} 
                  className="p-1.5 hover:bg-slate-700 text-slate-400 hover:text-red-400 rounded-md transition-colors"
                >
                   <Icons.X />
                </button>
             </div>
          )}

          {/* Input Bar */}
          <div className="relative group">
            <input 
              type="file" 
              ref={fileInputRef}
              onChange={handleFileSelect}
              className="hidden" 
              accept="video/*,image/*"
            />
            
            <div className="flex gap-2">
               <button 
                onClick={() => fileInputRef.current?.click()}
                className="p-3 text-slate-400 hover:text-blue-400 hover:bg-slate-800 rounded-xl border border-transparent hover:border-slate-700 transition-all duration-200"
                title="Attach Video"
               >
                 <Icons.Paperclip />
               </button>
               
               <div className="flex-1 relative">
                 <input
                    type="text"
                    value={prompt}
                    onChange={(e) => setPrompt(e.target.value)}
                    onKeyDown={(e) => e.key === "Enter" && !isProcessing && handleSend()}
                    placeholder={file ? "Add instructions..." : "Describe the video or upload..."}
                    disabled={isProcessing}
                    className="w-full bg-slate-800/50 hover:bg-slate-800 border border-slate-700 hover:border-slate-600 rounded-xl pl-4 pr-12 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/50 focus:border-blue-500 text-slate-100 placeholder-slate-500 transition-all shadow-sm"
                  />
                  <button 
                    onClick={handleSend}
                    disabled={isProcessing || (!prompt && !file)}
                    className="absolute right-1.5 top-1.5 p-1.5 bg-blue-600 hover:bg-blue-500 text-white rounded-lg disabled:opacity-50 disabled:bg-slate-700 transition-colors shadow-lg shadow-blue-900/20"
                  >
                    <Icons.Send />
                  </button>
               </div>
            </div>
          </div>
          
          <div className="mt-3 flex justify-center">
            <span className="text-[10px] text-slate-600 font-medium">Gemini 3 Flash • Fal.ai MCP</span>
          </div>
        </div>
      </div>

      {/* Main Content: Workflow Visualization */}
      <div className="flex-1 bg-slate-950 relative overflow-hidden flex flex-col p-6">
        {/* Ambient Background */}
        <div className="absolute top-0 left-0 w-full h-full overflow-hidden pointer-events-none">
           <div className="absolute -top-[20%] -right-[10%] w-[600px] h-[600px] rounded-full bg-blue-900/10 blur-[100px]"></div>
           <div className="absolute top-[40%] -left-[10%] w-[500px] h-[500px] rounded-full bg-purple-900/10 blur-[100px]"></div>
           <div className="absolute inset-0 bg-[url('https://grainy-gradients.vercel.app/noise.svg')] opacity-[0.03]"></div>
        </div>

        {currentPlan ? (
          <PlanViewer data={currentPlan} />
        ) : (
          <div className="h-full flex flex-col items-center justify-center relative z-10 animate-fade-in">
             <div className="w-24 h-24 rounded-3xl bg-slate-900/50 border border-slate-800 flex items-center justify-center mb-8 shadow-2xl rotate-3 transition-transform hover:rotate-0 duration-500 group">
                <div className="text-slate-700 group-hover:text-blue-500 transition-colors duration-500">
                   <svg className="w-10 h-10" fill="none" stroke="currentColor" strokeWidth="1.5" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M19.5 14.25v-2.625a3.375 3.375 0 00-3.375-3.375h-1.5A1.125 1.125 0 0113.5 7.125v-1.5a3.375 3.375 0 00-3.375-3.375H8.25m0 12.75h7.5m-7.5 3H12M10.5 2.25H5.625c-.621 0-1.125.504-1.125 1.125v17.25c0 .621.504 1.125 1.125 1.125h12.75c.621 0 1.125-.504 1.125-1.125V11.25a9 9 0 00-9-9z" /></svg>
                </div>
             </div>
             <h2 className="text-3xl font-bold text-slate-100 mb-3 tracking-tight">Ready to build</h2>
             <p className="text-slate-500 max-w-md text-center text-sm leading-relaxed">
               Upload a video to the chat on the left. I will analyze its visual composition and generate a precise cloning workflow.
             </p>
             
             <div className="mt-12 flex gap-4">
                {[
                  { label: "Scene Detection", color: "bg-blue-500/10 text-blue-400 border-blue-500/20" },
                  { label: "Motion Analysis", color: "bg-purple-500/10 text-purple-400 border-purple-500/20" },
                  { label: "Prompt Engineering", color: "bg-emerald-500/10 text-emerald-400 border-emerald-500/20" }
                ].map((tag) => (
                  <span key={tag.label} className={`px-3 py-1.5 rounded-full text-xs font-medium border ${tag.color}`}>
                    {tag.label}
                  </span>
                ))}
             </div>
          </div>
        )}
      </div>
    </div>
  );
};

const container = document.getElementById("root");
if (container) {
  const root = createRoot(container);
  root.render(<App />);
}