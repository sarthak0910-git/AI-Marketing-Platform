const Groq = require("groq-sdk");

let groq;

const generateAIContent = async (prompt) => {
  groq ??= new Groq({ apiKey: process.env.GROQ_API_KEY });
  const completion = await groq.chat.completions.create({
    model: "llama-3.3-70b-versatile",
    messages: [
      {
        role: "user",
        content: prompt,
      },
    ],
  });

  return completion.choices[0].message.content;
};

module.exports = { generateAIContent };