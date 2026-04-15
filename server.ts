import express from "express";
import { createServer as createViteServer } from "vite";
import path from "path";
import { fileURLToPath } from "url";
import multer from "multer";
import { createRequire } from "module";
const require = createRequire(import.meta.url);
const pdf = require("pdf-parse");
import axios from "axios";
import dotenv from "dotenv";

import fs from "fs";

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Ensure EduAtom directory structure exists
const eduatomRoot = path.join(process.cwd(), "eduatom-vault");
const dirs = [
  "raw",
  "wiki/concepts",
  "wiki/essays",
  "graph",
  "user"
];

dirs.forEach(dir => {
  const fullPath = path.join(eduatomRoot, dir);
  if (!fs.existsSync(fullPath)) {
    fs.mkdirSync(fullPath, { recursive: true });
  }
});

const uploadDir = path.join(eduatomRoot, "raw");

const app = express();
const PORT = 3000;

// Middleware
app.use(express.json({ limit: "100mb" }));
app.use(express.urlencoded({ limit: "100mb", extended: true }));

// Multer setup for file uploads - using disk storage to save RAM
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, uploadDir);
  },
  filename: (req, file, cb) => {
    // Sanitize filename to avoid issues with special characters
    const safeName = file.originalname.replace(/[^a-z0-9.]/gi, "_").toLowerCase();
    cb(null, `${Date.now()}-${safeName}`);
  }
});

const upload = multer({ 
  storage: storage,
  limits: {
    fileSize: 100 * 1024 * 1024 // 100MB limit
  }
});

// Semantic chunking logic
function semanticChunking(text: string, maxChunkSize = 1500) {
  // Pre-process to ensure questions and explanations have clear paragraph breaks
  let processedText = text
    .replace(/\n(Q?[0-9]{1,3}\.)/g, '\n\n$1')
    .replace(/\n(Explanation|Answer|Ans|Solution)\s*:/gi, '\n\n**$1:**\n');

  const paragraphs = processedText.split(/\n\s*\n/);
  const chunks: string[] = [];
  let currentChunk = "";

  const isNewItem = (para: string) => {
    const trimmed = para.trim();
    // Detect Question numbers like "1.", "Q1.", "12."
    if (/^(Q?\d{1,3}\.)/.test(trimmed)) return true;
    // Detect typical news headers (short, capitalized, or numbered)
    if (/^(\d+\.\s+[A-Z])/.test(trimmed)) return true;
    // Detect "News:" or "Topic:" prefixes
    if (/^(News|Topic|Article)\s*:/i.test(trimmed)) return true;
    return false;
  };

  for (const para of paragraphs) {
    const trimmedPara = para.trim();
    if (!trimmedPara) continue;

    // Force a new chunk if we hit a new distinct item (like a new question)
    if (isNewItem(trimmedPara) && currentChunk.trim().length > 100) {
      chunks.push(currentChunk.trim());
      currentChunk = "";
    }

    // If a single paragraph is larger than maxChunkSize, we have to break it
    if (trimmedPara.length > maxChunkSize) {
      if (currentChunk) chunks.push(currentChunk.trim());
      
      let remainingPara = trimmedPara;
      while (remainingPara.length > maxChunkSize) {
        chunks.push(remainingPara.substring(0, maxChunkSize).trim());
        remainingPara = remainingPara.substring(maxChunkSize);
      }
      currentChunk = remainingPara;
      continue;
    }

    if ((currentChunk + trimmedPara).length > maxChunkSize) {
      if (currentChunk.trim()) chunks.push(currentChunk.trim());
      currentChunk = trimmedPara;
    } else {
      currentChunk += (currentChunk ? "\n\n" : "") + trimmedPara;
    }
  }
  if (currentChunk.trim()) chunks.push(currentChunk.trim());
  return chunks;
}

// Telegram Bot Config
const TELEGRAM_BOT_TOKEN = process.env.TELEGRAM_BOT_TOKEN;
const TELEGRAM_CHAT_ID = process.env.TELEGRAM_CHAT_ID;

// Store processed documents for Telegram access
const documentStore: Record<string, { text: string; chunks: string[] }> = {};
let lastProcessedDocId = "";

async function sendToTelegram(message: string) {
  if (!TELEGRAM_BOT_TOKEN || !TELEGRAM_CHAT_ID) return;
  try {
    await axios.post(`https://api.telegram.org/bot${TELEGRAM_BOT_TOKEN}/sendMessage`, {
      chat_id: TELEGRAM_CHAT_ID,
      text: message,
      parse_mode: "Markdown"
    });
  } catch (error) {
    console.error("Error sending to Telegram:", error);
  }
}

// Simple Telegram Polling for Commands
if (TELEGRAM_BOT_TOKEN) {
  let lastUpdateId = 0;
  setInterval(async () => {
    try {
      const response = await axios.get(`https://api.telegram.org/bot${TELEGRAM_BOT_TOKEN}/getUpdates?offset=${lastUpdateId + 1}`);
      const updates = response.data.result;
      for (const update of updates) {
        lastUpdateId = update.update_id;
        const message = update.message;
        if (!message || !message.text) continue;

        const text = message.text.toLowerCase();
        const chatId = message.chat.id;

        if (text === "/start") {
          await sendToTelegram("Welcome to GraphMind AI. Commands:\n/chunk - Get next chunk\n/summary - Get document summary\n/status - Check current document");
        } else if (text === "/chunk") {
          const doc = documentStore[lastProcessedDocId];
          if (doc) {
            const randomChunk = doc.chunks[Math.floor(Math.random() * doc.chunks.length)];
            await sendToTelegram(`*Random Insight Chunk:*\n\n${randomChunk}`);
          } else {
            await sendToTelegram("No document loaded in workspace.");
          }
        } else if (text === "/status") {
          await sendToTelegram(lastProcessedDocId ? `Current Document: ${lastProcessedDocId}` : "No document active.");
        }
      }
    } catch (error) {
      // Silently fail polling errors
    }
  }, 5000);
}

// API Routes
app.post("/api/upload", upload.single("file"), async (req: any, res) => {
  const startTime = Date.now();
  console.log(`[${new Date().toISOString()}] Upload Start: ${req.file?.originalname} (${req.file?.size} bytes, ${req.file?.mimetype})`);
  try {
    if (!req.file) {
      return res.status(400).json({ error: "No file uploaded" });
    }

    const isPDF = req.file.mimetype === "application/pdf" || 
                 req.file.originalname.toLowerCase().endsWith(".pdf");
    const isText = req.file.mimetype === "text/plain" || 
                  req.file.originalname.toLowerCase().endsWith(".txt") ||
                  req.file.originalname.toLowerCase().endsWith(".md");

    const docId = req.file.originalname;
    let text = "";
    if (isPDF) {
      if (req.file.size > 30 * 1024 * 1024) {
        if (fs.existsSync(req.file.path)) fs.unlinkSync(req.file.path);
        return res.status(400).json({ error: "PDF is too large for server fallback. Please use a smaller file or ensure client-side extraction works." });
      }
      console.log(`[${docId}] Parsing PDF...`);
      try {
        const fileBuffer = fs.readFileSync(req.file.path);
        const data = await pdf(fileBuffer);
        text = data.text;
        console.log(`[${docId}] PDF Parsed: ${data.numpages} pages, ${text.length} chars`);
        fs.unlinkSync(req.file.path);
      } catch (pdfError: any) {
        console.error(`[${req.file?.originalname}] PDF Parse Error:`, pdfError);
        if (fs.existsSync(req.file.path)) fs.unlinkSync(req.file.path);
        return res.status(500).json({ error: "Failed to parse PDF content. It might be too large or corrupted." });
      }
    } else if (isText) {
      text = fs.readFileSync(req.file.path, "utf-8");
      fs.unlinkSync(req.file.path);
    } else {
      // Try to read as text anyway if it's not a PDF
      try {
        text = fs.readFileSync(req.file.path, "utf-8");
        fs.unlinkSync(req.file.path);
      } catch (e) {
        if (fs.existsSync(req.file.path)) fs.unlinkSync(req.file.path);
        return res.status(400).json({ error: "Unsupported file type. Please upload PDF, TXT, or MD." });
      }
    }

    if (!text || text.trim().length < 10) {
      return res.status(400).json({ error: "No readable text found in the document." });
    }

    const chunks = semanticChunking(text);
    
    console.log(`[${docId}] Processed: ${chunks.length} chunks in ${Date.now() - startTime}ms`);
    
    // Save meta info
    const metaPath = path.join(uploadDir, `${req.file.filename}.meta.json`);
    fs.writeFileSync(metaPath, JSON.stringify({
      id: docId,
      originalName: req.file.originalname,
      uploadDate: new Date().toISOString(),
      size: req.file.size,
      mimetype: req.file.mimetype
    }));

    documentStore[docId] = { text, chunks };
    lastProcessedDocId = docId;

    if (TELEGRAM_BOT_TOKEN && TELEGRAM_CHAT_ID) {
      sendToTelegram(`✅ *Document Loaded:* ${docId}\nTotal Chunks: ${chunks.length}\nUse /chunk to explore.`).catch(() => {});
    }

    res.json({ 
      text: text,
      chunks: chunks,
      totalChunks: chunks.length,
      isTruncated: false,
      docId: docId
    });
  } catch (error) {
    console.error("Upload error:", error);
    res.status(500).json({ error: "Failed to process file" });
  }
});

// Error handling for Multer
app.use((err: any, req: any, res: any, next: any) => {
  if (err instanceof multer.MulterError) {
    if (err.code === "LIMIT_FILE_SIZE") {
      return res.status(400).json({ error: "File is too large. Max size is 100MB." });
    }
    return res.status(400).json({ error: err.message });
  }
  next(err);
});

app.get("/api/health", (req, res) => {
  res.json({ status: "ok" });
});

// Vite middleware setup
async function startServer() {
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  const server = app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
  
  // Increase timeout for large file processing
  server.timeout = 600000; // 10 minutes
}

startServer();
