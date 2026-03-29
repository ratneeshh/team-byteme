const GROQ_BASE = "https://api.groq.com/openai/v1";

export async function transcribeAudio(audioBlob, apiKey, languageCode = "hi") {
  const formData = new FormData();
  formData.append("file", audioBlob, "audio.webm");
  formData.append("model", "whisper-large-v3");
  formData.append("language", languageCode);
  formData.append("response_format", "text");

  const response = await fetch(`${GROQ_BASE}/audio/transcriptions`, {
    method: "POST",
    headers: { Authorization: `Bearer ${apiKey}` },
    body: formData,
  });

  if (!response.ok) {
    const err = await response.json().catch(() => ({}));
    throw new Error(`Whisper API error: ${err.error?.message || response.statusText}`);
  }
  return (await response.text()).trim();
}

export async function extractClinicalEntities(transcript, apiKey, languageLabel = "Hindi") {
  const systemPrompt = `You are an expert clinical NLP physician. Extract structured medical information from a doctor-patient conversation spoken in ${languageLabel}.

Return ONLY a valid JSON object — no markdown, no explanation, no <think> tags:

{
  "chief_complaint": "main reason for visit",
  "symptoms": ["array of symptoms"],
  "duration": "how long symptoms present",
  "vitals": {
    "BP": "if mentioned",
    "Temperature": "if mentioned",
    "SpO2": "if mentioned",
    "Pulse": "if mentioned",
    "Weight": "if mentioned",
    "RR": "if mentioned",
    "Height": "if mentioned"
  },
  "diagnosis": ["primary and differential diagnoses"],
  "medications": ["prescribed medications with dose, route, frequency if mentioned"],
  "lab_orders": ["ordered investigations/tests"],
  "follow_up": "follow up instructions and duration",
  "patient_name": "if mentioned",
  "patient_age": "if mentioned",
  "patient_gender": "if mentioned",
  "allergies": ["if mentioned"],
  "comorbidities": ["existing conditions mentioned"],
  "soap": {
    "subjective": "Patient's own account: chief complaint, symptom history, duration, relevant history. Written as a clinical paragraph.",
    "objective": "Measurable clinical findings: vitals, examination findings, observations. Written as a clinical paragraph.",
    "assessment": "Clinical reasoning: diagnoses, differential diagnoses, severity. Written as a clinical paragraph.",
    "plan": "Management plan: medications prescribed, investigations ordered, referrals, lifestyle advice, follow-up. Written as a clinical paragraph."
  },
  "icd10_suggestions": ["up to 3 likely ICD-10 codes with descriptions e.g. J06.9 - Acute upper respiratory infection"],
  "red_flags": ["any concerning symptoms or findings that need urgent attention — omit key if none"],
  "drug_interactions": ["potential interactions between prescribed medications — omit key if none"]
}

Translate all terms to English. Be clinically precise. Remove keys with empty arrays or null values.`;

  const response = await fetch(`${GROQ_BASE}/chat/completions`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model: "qwen/qwen3-32b",
      messages: [
        { role: "system", content: systemPrompt },
        { role: "user", content: `Extract clinical entities from this transcript:\n\n${transcript}` },
      ],
      max_tokens: 2500,
      temperature: 0.1,
    }),
  });

  if (!response.ok) {
    const err = await response.json().catch(() => ({}));
    throw new Error(`Qwen3 API error: ${err.error?.message || response.statusText}`);
  }

  const data = await response.json();
  const content = data.choices[0]?.message?.content || "{}";
  try {
    const noThink = content.replace(/<think>[\s\S]*?<\/think>/gi, "").trim();
    const clean = noThink.replace(/```json\n?|```\n?/g, "").trim();
    return JSON.parse(clean);
  } catch {
    console.warn("JSON parse failed, returning raw:", content);
    return { chief_complaint: content };
  }
}

export async function translateTranscript(transcript, apiKey) {
  const response = await fetch(`${GROQ_BASE}/chat/completions`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model: "qwen/qwen3-32b",
      messages: [
        {
          role: "system",
          content:
            "You are a medical translator. Translate the following doctor-patient conversation transcript to English. Preserve all medical terms accurately. Return only the translated text, no explanation, no <think> tags.",
        },
        { role: "user", content: transcript },
      ],
      max_tokens: 2000,
      temperature: 0.1,
    }),
  });

  if (!response.ok) {
    const err = await response.json().catch(() => ({}));
    throw new Error(err.error?.message || response.statusText);
  }

  const data = await response.json();
  return (data.choices[0]?.message?.content || "")
    .replace(/<think>[\s\S]*?<\/think>/gi, "")
    .trim();
}
