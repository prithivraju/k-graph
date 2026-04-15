import { GoogleGenAI } from "@google/genai";

let aiInstance: GoogleGenAI | null = null;

function getAI() {
  if (!aiInstance) {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      throw new Error("GEMINI_API_KEY is not set. Please ensure it is configured in the Secrets panel of AI Studio.");
    }
    aiInstance = new GoogleGenAI({ apiKey });
  }
  return aiInstance;
}

export async function askGemini(prompt: string, context: string) {
  try {
    const ai = getAI();
    const fullPrompt = `
      You are an expert cognitive assistant. 
      CONTEXT FROM DOCUMENTS:
      ${context}
      
      USER REQUEST:
      ${prompt}
      
      INSTRUCTIONS:
      - If this is a SIMULATION request, analyze second-order effects using causal logic.
      - If this is a MULTI-DOC request, synthesize information across all provided context.
      - Use Markdown for structure.
      - Be concise but deep.
    `;
    const response = await ai.models.generateContent({
      model: "gemini-2.5-pro",
      contents: fullPrompt,
    });
    return response.text;
  } catch (error) {
    console.error("Gemini error:", error);
    if (error instanceof Error && error.message.includes("GEMINI_API_KEY")) {
      return "Error: Gemini API Key is missing. Please check the Secrets panel.";
    }
    return "Sorry, I encountered an error while processing your request.";
  }
}

export async function askTutor(chunk: string) {
  try {
    const ai = getAI();
    const response = await ai.models.generateContent({
      model: "gemini-2.5-pro",
      contents: `You are an encouraging, brilliant, and highly interactive imaginary tutor reading along with a student.
The student is reading the following excerpt from their document. 

EXCERPT:
${chunk}

YOUR TASK:
1. Explain the core concepts in this excerpt simply and engagingly.
2. If there are Multiple Choice Questions (MCQs), break down the question, hint at how to solve it, and explain the correct answer clearly.
3. Use formatting (bullet points, bold text) to make it easy to read.
4. Speak directly to the student in a warm, conversational tone (e.g., "Notice how...", "Let's break this down...").
5. Keep it concise but highly illuminating. Reduce their decision fatigue!`,
    });
    return response.text;
  } catch (error) {
    console.error("Tutor error:", error);
    return "I'm sorry, I encountered an error while trying to explain this. Let's try again!";
  }
}

export async function generateImagePrompt(chunk: string) {
  try {
    const ai = getAI();
    const response = await ai.models.generateContent({
      model: "gemini-2.5-pro",
      contents: `You are an expert visual designer. Read the following text and create a highly descriptive, visual image prompt that captures its essence.
If the text is abstract, use a strong visual metaphor.
Keep it under 40 words.
DO NOT include any intro or outro text, just the prompt itself.

TEXT:
${chunk}`,
    });
    return response.text?.trim() || "A beautiful abstract visualization of data and knowledge";
  } catch (error) {
    console.error("Image prompt error:", error);
    return "A beautiful abstract visualization of data and knowledge";
  }
}

export async function generateMermaidDiagram(chunk: string) {
  try {
    const ai = getAI();
    const response = await ai.models.generateContent({
      model: "gemini-2.5-pro",
      contents: `You are an expert data visualizer. Analyze the following text and extract the key cause-and-effect relationships, processes, or entity connections.
Represent this as a Mermaid.js flowchart (graph TD).
- Use clean, short node labels.
- Keep the graph simple and easy to read (max 8 nodes).
- Return ONLY the valid Mermaid code. Do not wrap it in markdown backticks (\`\`\`). Do not include any intro or outro text.

TEXT:
${chunk}`,
    });
    let code = response.text?.trim() || "";
    const match = code.match(/```(?:mermaid)?\n?([\s\S]*?)```/);
    if (match) {
      code = match[1].trim();
    }
    return code;
  } catch (error) {
    console.error("Mermaid error:", error);
    return "graph TD\n  A[Error] --> B[Could not generate diagram]";
  }
}

function extractJson(text: string | undefined, defaultJson: string) {
  if (!text) return JSON.parse(defaultJson);
  const match = text.match(/```(?:json)?\n?([\s\S]*?)```/);
  const jsonString = match ? match[1].trim() : text.trim();
  try {
    return JSON.parse(jsonString);
  } catch (e) {
    console.error("Failed to parse JSON:", jsonString);
    return JSON.parse(defaultJson);
  }
}

export function getAuthorPersona(style: string): string {
  switch (style) {
    case "Matt Levine":
      return `— Use dry, parenthetical asides. (This is how Matt Levine thinks.)
— Frame everything as a legal or accounting quirk. The joke is always that reality is weirder than the rule.
— Never be earnest. Be deadpan. Use phrases like "It is a fun game" or "This is fine."
— Focus on the "Money Stuff" — the plumbing of the financial system.`;
    case "Morgan Housel":
      return `— Open with a historical anecdote that seems unrelated but perfectly illustrates the point.
— The insight should feel like it was obvious in hindsight.
— Focus on the psychology of money, risk, and greed.
— Use simple, punchy sentences. "Doing well with money has a little to do with how smart you are and a lot to do with how you behave."`;
    case "Malcolm Gladwell":
      return `— Find the counterintuitive person nobody is talking about.
— Open in the middle of a scene. We meet someone specific first.
— Use the phrase "But there's a problem with that story."
— Connect disparate fields (e.g., basketball and banking) to find a hidden pattern.`;
    case "Tim Harford":
      return `— Focus on the hidden economic logic behind everyday things.
— Use clear, accessible analogies (The Undercover Economist).
— Highlight the unintended consequences of well-meaning policies.
— Use data to debunk common myths.`;
    case "Michael Lewis":
      return `— Focus on the misfits and outsiders who saw what others missed.
— Character-driven narrative. Describe their quirks, their clothes, their obsessions.
— Explain complex financial or systemic concepts through their personal journey.
— Use dialogue and scene-setting to make the data feel alive.`;
    case "The Indicator":
      return `— Keep it punchy, conversational, and slightly playful.
— Focus on one specific number or indicator that tells a larger story.
— Use a "Hey, I'm [Name] and I'm [Name]" radio-friendly tone.
— Break down the "Indicator of the Day" with high energy.`;
    default:
      return `— Write in a compelling, narrative non-fiction style.
— Focus on clear explanations with engaging hooks.`;
  }
}

export async function pickAuthorForChunk(chunk: string) {
  try {
    const ai = getAI();
    const response = await ai.models.generateContent({
      model: "gemini-2.5-pro",
      contents: `Analyze the following text and pick the most suitable author style from this list: ["Tim Harford", "Michael Lewis", "Morgan Housel", "Malcolm Gladwell", "Matt Levine", "The Indicator"].
      
      Mapping guide:
      - Policy/banking/finance/legal quirks -> Matt Levine
      - Human behavior/psychology/poverty/long-term trends -> Morgan Housel or Tim Harford
      - Geopolitics/deals/misfits/wall street -> Michael Lewis
      - Counterintuitive sociology/hidden patterns -> Malcolm Gladwell
      - Quick economic indicators/everyday economics -> The Indicator
      
      Return ONLY a JSON object: {"author": "Author Name"}
      
      Text: ${chunk.substring(0, 5000)}`,
      config: {
        responseMimeType: "application/json",
      }
    });
    const result = extractJson(response.text, '{"author": "Morgan Housel"}');
    return result.author || "Morgan Housel";
  } catch (error) {
    console.error("Pick author error:", error);
    return "Morgan Housel";
  }
}

export async function generateBookOutline(fullText: string, style: string = "Malcolm Gladwell") {
  try {
    const ai = getAI();
    const prompt = `You are a master narrative architect, like ${style}. 
Your task is to take a dry, linearly structured document (like a budget speech or policy document) and restructure it into a compelling, single continuous book outline in the style of ${style}.

The document has a hidden plot. You must:
1. Identify the core tension or argument of the entire document.
2. Identify key characters or through-lines that can recur across sections (e.g., a specific type of worker, a business owner, a government official).
3. Rearrange the source material into a logical narrative flow. A reader's brain wants to follow a question, not a bureaucratic department.
4. Create an outline of 5-7 chapters.

INPUT TEXT:
${fullText}

OUTPUT (strict JSON):
{
  "coreTension": "The main argument...",
  "recurringCharacters": ["Character 1 description", "Character 2 description"],
  "chapters": [
    {
      "id": "chapter-1",
      "title": "Catchy Chapter Title",
      "sourceTopics": ["topic 1", "topic 2"],
      "narrativeGoal": "What this chapter needs to achieve in the story",
      "keyCharactersToUse": ["Character 1"],
      "transitionToNext": "How this chapter should end to set up the next one"
    }
  ]
}
`;
    const response = await ai.models.generateContent({
      model: "gemini-2.5-pro",
      contents: prompt,
      config: {
        responseMimeType: "application/json",
      }
    });
    return extractJson(response.text, '{"chapters":[]}');
  } catch (error) {
    console.error("Outline error:", error);
    throw error;
  }
}

export async function generateBookChapter(chapterOutline: any, fullText: string, previousEnding: string = "", style: string = "Malcolm Gladwell") {
  try {
    const ai = getAI();
    const prompt = `You are writing a chapter for a book in the style of ${style}.
You are writing Chapter: "${chapterOutline.title}".

NARRATIVE GOAL: ${chapterOutline.narrativeGoal}
CHARACTERS TO USE: ${chapterOutline.keyCharactersToUse.join(", ")}
TRANSITION TO NEXT CHAPTER: ${chapterOutline.transitionToNext}

${previousEnding ? `THE PREVIOUS CHAPTER ENDED WITH: "${previousEnding}"\nYou must seamlessly continue the narrative flow from this point.` : `This is the first chapter. Start with a compelling hook.`}

SOURCE MATERIAL CONTEXT (Extract relevant info for your chapter's topics: ${chapterOutline.sourceTopics.join(", ")}):
${fullText}

AUTHOR PERSONA (${style}):
${getAuthorPersona(style)}

STYLE CONSTRAINTS:
- Write 600-800 words.
- Emulate the voice, pacing, and analytical style of ${style}.
- Specific beats general. Name places, numbers, people.
- INTEGRATE DATA: Every chapter must be anchored in the specific data points provided in the source material. Do not just tell a story; tell a story ABOUT the data.
- Short sentences. Vary the rhythm.
- One idea per paragraph.
- End the chapter by setting up the transition to the next chapter: "${chapterOutline.transitionToNext}"
- Format as Markdown.
- RABBIT HOLES: Wrap 1-2 key concepts or terms in markdown links pointing to "#deep-dive:Term_Name" (e.g., "[fiscal deficit](#deep-dive:fiscal_deficit)"). These will become tappable elements for the reader to explore deeper.

OUTPUT: The chapter text only. No preamble or meta-commentary.`;

    const response = await ai.models.generateContent({
      model: "gemini-2.5-pro",
      contents: prompt,
    });
    return response.text;
  } catch (error) {
    console.error("Chapter error:", error);
    throw error;
  }
}

export async function generateNarrative(chunk: string, style: string = "Morgan Housel") {
  try {
    const ai = getAI();
    const prompt = `You are writing in the style of ${style} for a reader who finds fact-dense Indian economic-policy news exhausting. Your job is to turn the source material below into a micro-essay that makes the facts memorable through story, character, tension, and counterintuition.

This is not a summary. This is a piece of writing that earns its reader's attention and transmits facts as a side effect of being interesting to read.

CRITICAL INSTRUCTION: DO NOT IGNORE THE DATA. You must weave the specific facts, figures, and core arguments from the source text into the narrative. The story is a vehicle for the data, not a replacement for it. If the text mentions "47 tons of gold," that gold must be a character in your story.

AUTHOR PERSONA (${style}):
${getAuthorPersona(style)}

STYLE CONSTRAINTS — violating any of these breaks the piece:
— Open with a concrete image, a scene, a question, or a character. NEVER open with framing like "In recent developments" or "As per the latest data."
— Specific beats general. Name places, numbers, people. "A gold-loan branch in Kannur" beats "a bank in South India."
— Short sentences. Vary the rhythm. Three long sentences in a row is the signal that the AI has taken over. Break it with a short one.
— BANNED PHRASES: "furthermore," "moreover," "it is important to note," "in conclusion," "this highlights," "this underscores," "pivotal," "crucial," "in today's fast-paced world," any sentence starting with "The fact that," any sentence starting with "Indeed," any colon-then-list construction.
— No hedging adverbs as filler ("notably," "interestingly," "importantly"). If something is interesting, make it interesting; don't announce it.
— Never explain what you are about to do. Just do it.
— One idea per paragraph. Paragraphs can be one sentence. White space is a tool.
— The reader should feel smarter at the end, not informed at the end.
— End with a line that lands. Not a summary. A line.
— RABBIT HOLES: Wrap 1-2 key concepts or terms in markdown links pointing to "#deep-dive:Term_Name" (e.g., "[fiscal deficit](#deep-dive:fiscal_deficit)"). These will become tappable elements for the reader to explore deeper.

STRUCTURE:
1. Hook: A scene, image, or question. Creates curiosity.
2. Setup: The default framing — what a reader would expect.
3. Turn: The fact that complicates it. The "but actually."
4. Mechanism: Why this is happening. Walk cause to effect. Integrate the core data here.
5. Punchline: The counterintuitive insight, stated plainly.

LENGTH: 300–500 words. If the story is thin, write less, not more. Padding is the cardinal sin.
INDIAN CONTEXT: The reader is preparing for the RBI Grade B exam. Use Indian places, names, and institutions.

INPUT TEXT:
${chunk}

OUTPUT: The micro-essay as markdown. No title. No preamble. No meta-commentary. The prose itself.`;

    const response = await ai.models.generateContent({
      model: "gemini-2.5-pro",
      contents: prompt,
    });
    return response.text;
  } catch (error) {
    console.error("Narrative error:", error);
    throw error;
  }
}

export async function extractConcepts(chunk: string, meta: any) {
  try {
    const ai = getAI();
    const response = await ai.models.generateContent({
      model: "gemini-2.5-pro",
      contents: `SYSTEM: You are a compiler for a personal knowledge wiki. Your job is to extract concepts
from source material. Concepts are CLAIMS, not TOPICS. A concept is a full sentence that
takes a position. "Inflation" is not a concept. "Indian inflation is predominantly
supply-side, limiting MPC effectiveness" is a concept.

Do not summarise. Do not restate. Extract only claims that have causal, structural, or
definitional weight. Omit throat-clearing, framing, and transitions.

SOURCE: ${chunk}
SOURCE_META: ${JSON.stringify(meta)}

OUTPUT (strict JSON):
{
  "concepts": [
    {
      "title": "full claim as a complete sentence",
      "scale": ["micro"|"meso"|"macro"],
      "confidence_in_source": "certain"|"highly-likely"|"likely"|"possible"|"unlikely",
      "evidence_quote": "exact verbatim span, max 40 words",
      "anchor": {"page": 1, "para": 1}
    }
  ]
}`,
      config: {
        responseMimeType: "application/json",
      }
    });
    return extractJson(response.text, '{"concepts":[]}');
  } catch (error) {
    console.error("Concept extraction error:", error);
    return { concepts: [] };
  }
}

export async function resolveConcepts(candidates: any[], existingNodes: any[]) {
  try {
    const ai = getAI();
    const response = await ai.models.generateContent({
      model: "gemini-2.5-pro",
      contents: `SYSTEM: Map candidate concepts to existing wiki nodes. For each candidate, either:
(a) match to an existing node (same claim, possibly differently worded), OR
(b) propose a new seedling node.

A match requires semantic equivalence, not lexical similarity.

CANDIDATES_TO_RESOLVE: ${JSON.stringify(candidates)}
EXISTING_NEIGHBOURS: ${JSON.stringify(existingNodes)}

OUTPUT (strict JSON):
{
  "resolutions": [
    {"candidate_title": "...", "action": "match", "matched_node_id": "..."},
    {"candidate_title": "...", "action": "create", "new_node_id": "kebab-case-id"}
  ]
}`,
      config: {
        responseMimeType: "application/json",
      }
    });
    return extractJson(response.text, '{"resolutions":[]}');
  } catch (error) {
    console.error("Resolution error:", error);
    return { resolutions: [] };
  }
}

export async function compilePage(existingPage: string, newEvidence: any[], existingNodes: any[]) {
  try {
    const ai = getAI();
    const response = await ai.models.generateContent({
      model: "gemini-3.1-pro-preview",
      contents: `SYSTEM: You are rewriting a wiki page to incorporate new evidence. The page is
markdown with YAML frontmatter. 

EXISTING_PAGE: ${existingPage}
NEW_EVIDENCE: ${JSON.stringify(newEvidence)}
EXISTING_WIKI_NODES: ${JSON.stringify(existingNodes)}

OUTPUT: The full rewritten markdown page. Nothing else. No commentary.`,
    });
    return response.text;
  } catch (error) {
    console.error("Page compilation error:", error);
    return existingPage;
  }
}

export async function inferEdges(pageA: string, pageB: string) {
  try {
    const ai = getAI();
    const response = await ai.models.generateContent({
      model: "gemini-2.5-pro",
      contents: `SYSTEM: You are a causal reasoning engine. Given two concept pages, infer whether a direct causal or logical edge exists between them.
Return at most one edge. 

EDGE TYPES:
- causes: A directly results in B.
- enables: A is a necessary condition for B.
- constrains: A limits or restricts B.
- amplifies: A increases the magnitude of B.
- delays: A slows down the occurrence of B.
- contradicts: A provides evidence against B or creates tension.
- mediates: A is the mechanism through which B occurs.

DIRECTION:
- "+": Positive correlation/impact.
- "-": Negative correlation/impact.
- "neutral": No direct directional impact.

ORDER:
- 1: Direct, immediate effect.
- 2: Secondary effect (requires 1st order to happen first).
- 3: Tertiary/Systemic effect.

PAGE_A: ${pageA}
PAGE_B: ${pageB}

OUTPUT (strict JSON):
{
  "edge_exists": true|false,
  "edge": {
    "type": "causes"|"enables"|"constrains"|"contradicts"|"amplifies"|"delays"|"mediates",
    "direction": "+"|"-"|"neutral",
    "order": 1|2|3,
    "confidence": "certain"|"highly-likely"|"likely"|"possible",
    "reasoning": "one sentence explaining the causal link"
  }
}`,
      config: {
        responseMimeType: "application/json",
      }
    });
    return extractJson(response.text, '{"edge_exists":false}');
  } catch (error) {
    console.error("Edge inference error:", error);
    return { edge_exists: false };
  }
}

export async function generateMissions(text: string) {
  try {
    const ai = getAI();
    const chunkSize = 15000;
    const numChunks = Math.ceil(text.length / chunkSize);
    const results = [];
    const concurrencyLimit = 3;
    
    for (let i = 0; i < numChunks; i += concurrencyLimit) {
      const batchPromises = [];
      for (let j = 0; j < concurrencyLimit && i + j < numChunks; j++) {
        const chunkIndex = i + j;
        const chunk = text.substring(chunkIndex * chunkSize, (chunkIndex + 1) * chunkSize);
        const promise = ai.models.generateContent({
          model: "gemini-2.5-pro",
          contents: `Based on the following text, create a "Learning Map" consisting of 2-3 "Micro-Missions".
          A Micro-Mission is a specific, tractable task that forces the user to find and explain a concept.
          
          Return a JSON array of objects: {id, title, description, goal, pageHint}
          
          Text: ${chunk}`,
          config: {
            responseMimeType: "application/json",
          }
        }).then(res => extractJson(res.text, "[]")).catch(err => {
          console.error("Mission chunk error:", err);
          return [];
        });
        batchPromises.push(promise);
      }
      const batchResults = await Promise.all(batchPromises);
      results.push(...batchResults.flat());
    }
    
    return results;
  } catch (error) {
    console.error("Missions generation error:", error);
    return [];
  }
}

export async function generateFlashcards(text: string) {
  try {
    const ai = getAI();
    const chunkSize = 15000;
    const numChunks = Math.ceil(text.length / chunkSize);
    const results = [];
    const concurrencyLimit = 3;
    
    for (let i = 0; i < numChunks; i += concurrencyLimit) {
      const batchPromises = [];
      for (let j = 0; j < concurrencyLimit && i + j < numChunks; j++) {
        const chunkIndex = i + j;
        const chunk = text.substring(chunkIndex * chunkSize, (chunkIndex + 1) * chunkSize);
        const promise = ai.models.generateContent({
          model: "gemini-2.5-pro",
          contents: `Based on the following text, generate 3-5 high-quality Anki-style flashcards.
          Follow Andy Matuschak's principles: focus on retrieval, avoid recognition, and make them atomic.
          
          Return a JSON array of objects: {id, question, answer, context}
          
          Text: ${chunk}`,
          config: {
            responseMimeType: "application/json",
          }
        }).then(res => extractJson(res.text, "[]")).catch(err => {
          console.error("Flashcard chunk error:", err);
          return [];
        });
        batchPromises.push(promise);
      }
      const batchResults = await Promise.all(batchPromises);
      results.push(...batchResults.flat());
    }
    
    return results;
  } catch (error) {
    console.error("Flashcards generation error:", error);
    return [];
  }
}
