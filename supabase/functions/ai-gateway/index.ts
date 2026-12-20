// Supabase Edge Function: ai-gateway
//
// Proxies requests to the Google Gemini API so the API key never reaches
// the browser. Deploy with:
//   supabase functions deploy ai-gateway
//   supabase secrets set GEMINI_API_KEY=your-key-here
//
// The function requires a logged-in Supabase user (checked via the
// Authorization header Supabase automatically attaches to functions.invoke
// calls) so the shared free-tier key can't be abused by anonymous traffic.

import { createClient } from "jsr:@supabase/supabase-js@2";

const GEMINI_KEY = Deno.env.get("GEMINI_API_KEY");
const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SUPABASE_ANON_KEY = Deno.env.get("SUPABASE_ANON_KEY")!;

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

type Mode = "explain" | "infographic" | "generate_similar" | "auto_tag" | "annotate_image" | "extract_text";

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });

  if (!GEMINI_KEY) {
    return json({ error: "GEMINI_API_KEY مش متظبط على السيرفر. شغّل: supabase secrets set GEMINI_API_KEY=..." }, 500);
  }

  // Require a real logged-in user.
  const authHeader = req.headers.get("Authorization") ?? "";
  const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
    global: { headers: { Authorization: authHeader } },
  });
  const { data: userData, error: userErr } = await supabase.auth.getUser();
  if (userErr || !userData?.user) {
    return json({ error: "لازم تكون مسجّل دخول." }, 401);
  }

  let body: { mode?: Mode; text?: string; count?: number; image?: string; mimeType?: string };
  try {
    body = await req.json();
  } catch {
    return json({ error: "طلب غير صالح." }, 400);
  }

  const { mode, text, count, image, mimeType } = body;

  const isImageMode = mode === "annotate_image" || mode === "extract_text";
  if (!mode || (isImageMode && !image) || (!isImageMode && !text?.trim())) {
    return json({ error: "ناقص mode أو text أو image." }, 400);
  }

  const prompt = isImageMode ? buildImagePrompt(mode) : buildPrompt(mode, text!, count ?? 3);

  const parts: Record<string, unknown>[] = [{ text: prompt }];
  if (isImageMode && image) {
    parts.push({ inlineData: { mimeType: mimeType || "image/png", data: image } });
  }

  try {
    const geminiRes = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${GEMINI_KEY}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contents: [{ parts }],
          generationConfig: { responseMimeType: "application/json" },
        }),
      }
    );

    if (!geminiRes.ok) {
      const errText = await geminiRes.text();
      return json({ error: "Gemini رفض الطلب: " + errText.slice(0, 300) }, 502);
    }

    const data = await geminiRes.json();
    const raw = data?.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!raw) return json({ error: "ماجاش رد من Gemini." }, 502);

    const parsed = JSON.parse(raw);
    return json({ result: parsed });
  } catch (e) {
    return json({ error: "خطأ أثناء النداء على Gemini: " + String(e) }, 500);
  }
});

function buildPrompt(mode: Mode, text: string, count: number): string {
  if (mode === "generate_similar") {
    return `أنت مدرّس خبير. بناءً على السؤال النموذجي التالي، ولّد ${count} أسئلة جديدة شبيهة في الموضوع والمستوى والأسلوب لكن بصياغة وأرقام/تفاصيل مختلفة (مش نسخة طبق الأصل). ارجع JSON فقط بالشكل:
{"questions": [{"text": "نص السؤال الجديد", "difficulty": "سهل او متوسط او صعب"}]}
السؤال النموذجي:
"""${text}"""`;
  }
  if (mode === "auto_tag") {
    return `حلل نص السؤال التالي وارجع JSON فقط بالشكل:
{"subject": "اسم المادة الدراسية الأرجح بالعربي (مثلا: رياضيات، علوم، لغة عربية)", "lesson": "اسم الدرس/الموضوع الأرجح بالعربي باختصار", "difficulty": "easy او medium او hard"}
السؤال:
"""${text}"""`;
  }
  if (mode === "explain") {
    return `أنت مساعد لمدرّس عربي. حلل السؤال التالي وارجع JSON فقط بالشكل:
{"topic": "الموضوع/الدرس اللي السؤال بيتعلق بيه", "skill": "المهارة اللي السؤال بيقيسها", "difficulty": "سهل أو متوسط أو صعب", "explanation": "شرح مختصر (2-3 جمل) لأفضل طريقة إن الطالب يحل بيها السؤال ده، من غير ما تديله الإجابة النهائية مباشرة لو السؤال مقالي"}
السؤال:
"""${text}"""`;
  }
  // infographic: ask for a structured outline we render client-side as a designed page
  return `أنت مصمم تعليمي. حوّل المحتوى التالي إلى بنية انفوجرافيك تعليمي بالعربي. ارجع JSON فقط بالشكل:
{"title": "عنوان قصير وجذاب", "subtitle": "جملة فرعية", "accent": "اسم لون انجليزي قريب للمحتوى زي blue او green او amber", "sections": [{"heading": "عنوان القسم", "icon": "اسم ايموجي واحد مناسب", "points": ["نقطة 1", "نقطة 2", "نقطة 3"]}], "summary": "جملة ختامية تلخيصية"}
اجعل عدد الأقسام بين 3 و5، وكل قسم بين 2 و4 نقاط قصيرة وواضحة ومناسبة للطلاب.
المحتوى:
"""${text}"""`;
}

function buildImagePrompt(mode: Mode): string {
  if (mode === "extract_text") {
    return `استخرج كل النص الموجود في الصورة دي بالظبط زي ما هو (عربي أو انجليزي)، من غير أي تعليق أو شرح إضافي. ارجع JSON فقط بالشكل:
{"text": "كل النص المستخرج من الصورة"}`;
  }
  // annotate_image: ask Gemini to both understand the image's content AND
  // locate a few key regions in it, so the client can draw numbered
  // callout markers directly on the image (like an annotated screenshot).
  return `أنت مصمم تعليمي. اتأمل الصورة دي (ممكن تكون لقطة شاشة من برنامج، رسم توضيحي، أو صفحة من كتاب) واشرحها كانفوجرافيك تفاعلي. حدد من 3 لـ7 عناصر أو مناطق مهمة في الصورة واشرح كل واحد منهم باختصار شديد (جملة واحدة قصيرة). لازم تحدد مكان كل عنصر في الصورة بإحداثيات بالبيكسل النسبي (من 0 لـ 1000 في الاتجاهين) بالشكل [ymin, xmin, ymax, xmax] زي ما الصورة فعلا بتوريه. ارجع JSON فقط بالشكل:
{"title": "عنوان قصير لموضوع الصورة", "callouts": [{"label": "اسم قصير للعنصر", "explanation": "شرح جملة واحدة", "box": [ymin, xmin, ymax, xmax]}]}`;
}

function json(obj: unknown, status = 200) {
  return new Response(JSON.stringify(obj), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}
