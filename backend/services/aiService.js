const Groq = require("groq-sdk");

let groq;

const generateAIContent = async (prompt, { system, json = false, schema } = {}) => {
  groq ??= new Groq({ apiKey: process.env.GROQ_API_KEY });
  const completion = await require("./telemetry").measure(()=>groq.chat.completions.create({
    model: "openai/gpt-oss-20b",
    ...(schema ? { response_format: { type: "json_schema", json_schema: {
      name: "marketing_plan", strict: true, schema
    } }, reasoning_effort: "low" } : json ? { response_format: { type: "json_object" } } : {}),
    messages: [
      ...(system ? [{ role: "system", content: system }] : []),
      {
        role: "user",
        content: prompt,
      },
    ],
  }));

  return completion.choices[0].message.content;
};

module.exports = { generateAIContent };
