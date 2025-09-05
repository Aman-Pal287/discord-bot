import { Client, GatewayIntentBits } from "discord.js";
import dotenv from "dotenv";
import { google } from "googleapis";
import { GoogleGenAI } from "@google/genai";

dotenv.config();

// Discord client
const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildMessages,
    GatewayIntentBits.MessageContent,
  ],
});

// YouTube API setup
const youtube = google.youtube({
  version: "v3",
  auth: process.env.YOUTUBE_API_KEY,
});

// Gemini setup
const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
});

async function generateContent(prompt) {
  const response = await ai.models.generateContent({
    model: "gemini-2.0-flash",
    contents: prompt,
  });

  return response.text;
}

client.once("ready", () => {
  console.log(`✅ Logged in as ${client.user.tag}`);
});

// Command: !summarize-video <url>
client.on("messageCreate", async (message) => {
  if (!message.content.startsWith("!summarize-video") || message.author.bot)
    return;

  const parts = message.content.split(" ");
  const url = parts[1];

  if (!url || (!url.includes("youtube.com") && !url.includes("youtu.be"))) {
    return message.reply("⚠️ Please provide a valid YouTube link.");
  }

  try {
    // Extract videoId from URL
    const videoIdMatch = url.match(/(?:v=|youtu\.be\/)([^&]+)/);
    if (!videoIdMatch) return message.reply("⚠️ Could not extract video ID.");
    const videoId = videoIdMatch[1];

    // Fetch top comments
    const res = await youtube.commentThreads.list({
      part: "snippet",
      videoId,
      maxResults: 50,
      order: "relevance",
    });

    const comments = res.data.items
      ?.map((item) => item.snippet.topLevelComment.snippet.textDisplay)
      .join("\n")
      .slice(0, 1500);

    if (!comments) {
      return message.reply("❌ No comments found or comments are disabled.");
    }

    // Send comments to Gemini for summarization
    const prompt = `Summarize the following YouTube comments in clear bullet points:\n\n${comments}`;
    const summary = await generateContent(prompt);

    // Reply in Discord
    await message.reply(`📌 **Top Comments Summary:**\n${summary}`);
  } catch (err) {
    console.error("Error:", err);
    message.reply("❌ Failed to fetch or summarize comments.");
  }
});

client.login(process.env.DISCORD_BOT_TOKEN);
