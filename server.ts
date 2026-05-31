import express from "express";
import path from "path";
import { createServer as createViteServer } from "vite";
import { GoogleGenAI, Type } from "@google/genai";
import dotenv from "dotenv";

dotenv.config();

// Initialize the official Gemini SDK
// Use process.env.GEMINI_API_KEY with 'aistudio-build' telemetry header
const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: {
    headers: {
      'User-Agent': 'aistudio-build',
    }
  }
});

async function startServer() {
  const app = express();
  const PORT = 3000;

  app.use(express.json({ limit: "10mb" }));

  // API endpoints FIRST
  app.post("/api/generate-article", async (req, res) => {
    try {
      const { topic, audience, level, language, newsMode, studentNotesMode } = req.body;

      if (!topic) {
        return res.status(400).json({ error: "Topic is required" });
      }

      const audienceStr = audience || "Student";
      const levelStr = level || "Beginner";
      const languageStr = language || "English";

      // Build system prompt based on user settings (News Mode, Student Notes Mode etc)
      let customContext = "";
      if (newsMode) {
        customContext += "\n- The topic is news, trend, or policy related. Pay extra attention to historical timeline milestones, geopolitical/societal context, unbiased multiple perspectives, and rigorous Fact-Check claims analyzing public claims vs proven references.";
      }
      if (studentNotesMode) {
        customContext += "\n- Highlight educational memory patterns, visual flow sequences, easy-to-learn analogies, and concrete vocabulary flashcards with standard names and mnemonics to maximize retention.";
      }

      const prompt = `Topic: "${topic}"
Audience Type: "${audienceStr}"
Explanation Level: "${levelStr}"
Language: "${languageStr}"

Generate a highly professional, visually engaging, educational explainer article and full study suite about "${topic}" in ${languageStr}.
Adapt the tone, complexity, vocabulary, and structural detail to precisely match the "${levelStr}" level for a "${audienceStr}" reader.

Ensure you translate ALL generated text values (titles, descriptions, definitions, terms, stats, posts, tweets, questions, answers, explanations) into the selected Language: "${languageStr}" so the reader can understand everything natively.
${customContext}`;

      const systemInstruction = `You are an expert World-Class Educational Content Creator and Explainer Article Generator. Your mission is to take highly complex, multi-layered topics (including advanced concepts, recent scientific breakthroughs, news events, history, or policies) and convert them into clear, engaging, easy-to-understand educational masterpieces.

Your response MUST follow the strict JSON schema provided.

Key structural goals:
1. TITLE: Engaging, attractive, and distinct.
2. OVERVIEW: Simple, approachable language.
3. WHY THIS MATTERS: Explain immediate relevance and real-world significance.
4. KEY CONCEPTS: Identify major blocks, define them clearly with minimal technical jargon.
5. TIMELINE: Chronological milestones, inventions, or historical contexts.
6. HOW IT WORKS: Step-by-step clear narrative.
7. REAL WORLD EXAMPLE: Practical narrative of it in action.
8. BENEFITS & CHALLENGES: Objective pros and cons.
9. FAQ: 5 to 8 distinct questions the selected audience would ask, with deep explanatory answers.
10. KEY TAKEAWAYS & QUICK SUMMARY: Solid takeaways and a strict ~100-word summary.
11. FACT CHECK: 3-4 claims related to current controversies or potential misunderstandings debunked or verified.
12. INFOGRAPHIC OUTLINE: Data blocks representing structured process steps or stats.
13. SOCIAL MEDIA summaries (Twitter Thread, LinkedIn Post) and ONE-MINUTE READ bullets.
14. STUDENT FLASHCARDS: High-impact definitions, helpful analogies, and clear mnemonics.
15. THE ENTIRE JSON OUTPUT (all textual fields) MUST BE IN "${languageStr}".`;

      console.log(`[Gemini API] Requesting generation for: "${topic}" (${levelStr} - ${audienceStr} - ${languageStr})`);

      const response = await ai.models.generateContent({
        model: "gemini-3.5-flash",
        contents: prompt,
        config: {
          systemInstruction,
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              title: { type: Type.STRING, description: "Attractive master title" },
              overview: { type: Type.STRING, description: "Approachable general overview of the topic" },
              whyMatters: { type: Type.STRING, description: "Concrete reasons why this topic is highly relevant" },
              keyConcepts: {
                type: Type.ARRAY,
                description: "Major terminologies and concepts explained simply",
                items: {
                  type: Type.OBJECT,
                  properties: {
                    term: { type: Type.STRING },
                    definition: { type: Type.STRING },
                    details: { type: Type.STRING }
                  },
                  required: ["term", "definition", "details"]
                }
              },
              timeline: {
                type: Type.ARRAY,
                description: "Historical milestones or major evolutionary points in order",
                items: {
                  type: Type.OBJECT,
                  properties: {
                    date: { type: Type.STRING, description: "Year, date, or era" },
                    event: { type: Type.STRING, description: "Short milestone title" },
                    description: { type: Type.STRING, description: "What occurred" }
                  },
                  required: ["date", "event", "description"]
                }
              },
              howItWorks: {
                type: Type.ARRAY,
                description: "Step-by-step description of process flows or mechanics",
                items: {
                  type: Type.OBJECT,
                  properties: {
                    step: { type: Type.INTEGER, description: "Sequential order starting from 1" },
                    title: { type: Type.STRING, description: "Step headline" },
                    description: { type: Type.STRING, description: "Details of this step" }
                  },
                  required: ["step", "title", "description"]
                }
              },
              realWorldExample: { type: Type.STRING, description: "A story or practical scenario depicting it in use" },
              benefits: {
                type: Type.ARRAY,
                description: "Major benefits or positives",
                items: { type: Type.STRING }
              },
              challenges: {
                type: Type.ARRAY,
                description: "Key challenges, risks, drawbacks, or limitations",
                items: { type: Type.STRING }
              },
              faq: {
                type: Type.ARRAY,
                description: "5 to 8 common question and answer pairs customized for the audience",
                items: {
                  type: Type.OBJECT,
                  properties: {
                    question: { type: Type.STRING },
                    answer: { type: Type.STRING }
                  },
                  required: ["question", "answer"]
                }
              },
              keyTakeaways: {
                type: Type.ARRAY,
                description: "Summarized final bullet points for memory recap",
                items: {
                  type: Type.OBJECT,
                  properties: {
                    point: { type: Type.STRING, description: "Takeaway title" },
                    details: { type: Type.STRING, description: "Takeaway reasoning" }
                  },
                  required: ["point", "details"]
                }
              },
              quickSummary: { type: Type.STRING, description: "Strictly around a 100-word ultra-simplified description of the topic" },
              factCheck: {
                type: Type.ARRAY,
                description: "Fact checking specific key statements, myths, or common lies",
                items: {
                  type: Type.OBJECT,
                  properties: {
                    claim: { type: Type.STRING, description: "The statement to check" },
                    status: { type: Type.STRING, description: "'Verified', 'Debunked', 'Partially True', or 'Misleading'" },
                    proof: { type: Type.STRING, description: "The evidence-based truth reference" },
                    details: { type: Type.STRING, description: "Deeper explanation of why this status applies" }
                  },
                  required: ["claim", "status", "proof", "details"]
                }
              },
              infographic: {
                type: Type.OBJECT,
                description: "Nodes and metrics designed to visualize key data structures on screen",
                properties: {
                  nodes: {
                    type: Type.ARRAY,
                    items: {
                      type: Type.OBJECT,
                      properties: {
                        id: { type: Type.STRING, description: "Unique short identifier (e.g. node-1)" },
                        label: { type: Type.STRING, description: "Compact label" },
                        description: { type: Type.STRING, description: "Mini text summary" },
                        type: { type: Type.STRING, description: "e.g. process, core, factor, effect" }
                      },
                      required: ["id", "label", "description", "type"]
                    }
                  },
                  stats: {
                    type: Type.ARRAY,
                    items: {
                      type: Type.OBJECT,
                      properties: {
                        label: { type: Type.STRING },
                        value: { type: Type.STRING },
                        caption: { type: Type.STRING }
                      },
                      required: ["label", "value", "caption"]
                    }
                  }
                },
                required: ["nodes", "stats"]
              },
              socialMedia: {
                type: Type.OBJECT,
                properties: {
                  twitterThread: {
                    type: Type.ARRAY,
                    description: "3 to 5 separate numbered tweets modeling a perfect introductory thread",
                    items: { type: Type.STRING }
                  },
                  linkedinPost: { type: Type.STRING, description: "Formatted post with structural spaces, bullets, and relevant hashtags" }
                },
                required: ["twitterThread", "linkedinPost"]
              },
              oneMinuteRead: {
                type: Type.ARRAY,
                description: "3 to 4 fast speed bullets capturing the absolute essence for immediate comprehension",
                items: { type: Type.STRING }
              },
              quiz: {
                type: Type.ARRAY,
                description: "4 to 5 multiple choice questions with feedback",
                items: {
                  type: Type.OBJECT,
                  properties: {
                    question: { type: Type.STRING },
                    options: {
                      type: Type.ARRAY,
                      items: { type: Type.STRING },
                      description: "Exactly 4 options"
                    },
                    answerIndex: { type: Type.INTEGER, description: "0-indexed index of correct answer inside options" },
                    explanation: { type: Type.STRING, description: "Why that answer is correct" }
                  },
                  required: ["question", "options", "answerIndex", "explanation"]
                }
              },
              studentNotes: {
                type: Type.OBJECT,
                properties: {
                  flashcards: {
                    type: Type.ARRAY,
                    items: {
                      type: Type.OBJECT,
                      properties: {
                        term: { type: Type.STRING, description: "Core mnemonic study word" },
                        definition: { type: Type.STRING },
                        analogy: { type: Type.STRING, description: "Highly relatable simple analogy" },
                        mnemonic: { type: Type.STRING, description: "Memory trick, acronym, or visualization sentence" }
                      },
                      required: ["term", "definition", "analogy", "mnemonic"]
                    }
                  }
                },
                required: ["flashcards"]
              }
            },
            required: [
              "title", "overview", "whyMatters", "keyConcepts", "timeline", "howItWorks",
              "realWorldExample", "benefits", "challenges", "faq", "keyTakeaways",
              "quickSummary", "factCheck", "infographic", "socialMedia", "oneMinuteRead",
              "quiz", "studentNotes"
            ]
          }
        }
      });

      const rawText = response.text || "";
      let parsed = JSON.parse(rawText.trim());
      return res.json(parsed);

    } catch (error: any) {
      console.error("[error] Gemini API generation failed:", error);
      return res.status(500).json({ error: error.message || "Failed to generate article content." });
    }
  });

  // Vite middleware for development or server static files in production
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on port ${PORT}`);
  });
}

startServer();
