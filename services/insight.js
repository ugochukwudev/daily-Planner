const DEEPSEEK_BASE =
  process.env.DEEPSEEK_BASE_URL || "https://api.deepseek.com";
const DEEPSEEK_KEY = process.env.DEEPSEEK_API_KEY;

/**
 * Call DeepSeek chat completion
 */
async function callDeepSeek(systemPrompt, userPrompt) {
  if (!DEEPSEEK_KEY) return "AI insights disabled — set DEEPSEEK_API_KEY.";

  try {
    const res = await fetch(`${DEEPSEEK_BASE}/v1/chat/completions`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${DEEPSEEK_KEY}`,
      },
      body: JSON.stringify({
        model: "deepseek-chat",
        messages: [
          { role: "system", content: systemPrompt },
          { role: "user", content: userPrompt },
        ],
        max_tokens: 500,
        temperature: 0.7,
      }),
    });

    const data = await res.json();
    return data.choices?.[0]?.message?.content || "No insight generated.";
  } catch (err) {
    console.error("DeepSeek error:", err.message);
    return "Failed to generate insight.";
  }
}

/**
 * Generate a planning check when tasks are loaded for the day
 */
async function getPlanningInsight(tasks, capacity) {
  const totalHours = tasks.reduce((s, t) => s + t.hours, 0);
  const breakdown = tasks
    .map((t) => `- ${t.title} (${t.category}, ${t.hours}h)`)
    .join("\n");

  const system = `You are a brutally honest productivity coach for a software engineer and startup founder based in Nigeria. He tends to overcommit and spread himself thin across multiple projects. Your job is to keep him accountable and realistic. Be direct, no fluff — like a Nigerian elder who cares but doesn't sugarcoat. Keep responses under 100 words.`;

  const user = `Here's today's plan (capacity: ${capacity}h, loaded: ${totalHours}h):
${breakdown}

Give a quick take: Is this realistic? Any red flags? What should he prioritize or cut?`;

  return callDeepSeek(system, user);
}

/**
 * Generate end-of-day review
 */
async function getDayReview(dayLog, recentLogs) {
  const completionRate = dayLog.tasksPlanned
    ? Math.round((dayLog.tasksCompleted / dayLog.tasksPlanned) * 100)
    : 0;

  const taskList = dayLog.tasks
    .map((t) => `- [${t.done ? "✓" : "✗"}] ${t.title} (${t.category}, ${t.hours}h)`)
    .join("\n");

  const recentRates = recentLogs
    .slice(-7)
    .map(
      (l) =>
        `${l.date}: ${l.tasksPlanned ? Math.round((l.tasksCompleted / l.tasksPlanned) * 100) : 0}%`
    )
    .join(", ");

  const system = `You are a brutally honest productivity coach for a software engineer and startup founder. He struggles with focus and overcommitting. Review his day and give him real feedback. Identify patterns from recent history. Be direct but constructive — push him to be better. Under 150 words.`;

  const user = `Today's results (${dayLog.date}):
Completion: ${completionRate}% (${dayLog.tasksCompleted}/${dayLog.tasksPlanned} tasks, ${dayLog.hoursCompleted}/${dayLog.hoursPlanned}h)

Tasks:
${taskList}

Recent completion rates: ${recentRates || "No history yet"}

Give your honest review. What patterns do you see? What should change?`;

  return callDeepSeek(system, user);
}

/**
 * Weekly summary insight
 */
async function getWeeklyInsight(weekLogs) {
  if (!weekLogs.length) return "No data for this week yet.";

  const avgCompletion =
    weekLogs.reduce((s, l) => {
      return s + (l.tasksPlanned ? (l.tasksCompleted / l.tasksPlanned) * 100 : 0);
    }, 0) / weekLogs.length;

  const totalHoursDone = weekLogs.reduce((s, l) => s + l.hoursCompleted, 0);
  const totalHoursPlanned = weekLogs.reduce((s, l) => s + l.hoursPlanned, 0);

  const catBreakdown = {};
  weekLogs.forEach((l) => {
    l.tasks.forEach((t) => {
      if (!catBreakdown[t.category]) catBreakdown[t.category] = { planned: 0, done: 0 };
      catBreakdown[t.category].planned += t.hours;
      if (t.done) catBreakdown[t.category].done += t.hours;
    });
  });

  const catSummary = Object.entries(catBreakdown)
    .map(([cat, d]) => `${cat}: ${d.done.toFixed(1)}/${d.planned.toFixed(1)}h`)
    .join(", ");

  const system = `You are a brutally honest productivity coach for a startup founder/engineer. Analyze his week and give strategic advice. He tends to spread thin across multiple projects. Focus on patterns, what's working, what's not, and one specific thing to change next week. Under 200 words.`;

  const user = `This week's summary:
Days tracked: ${weekLogs.length}
Avg completion rate: ${avgCompletion.toFixed(0)}%
Hours: ${totalHoursDone.toFixed(1)}/${totalHoursPlanned.toFixed(1)}h done
Category breakdown: ${catSummary}

Day-by-day:
${weekLogs.map((l) => `${l.date}: ${l.tasksCompleted}/${l.tasksPlanned} tasks, ${l.hoursCompleted}/${l.hoursPlanned}h`).join("\n")}

Give your weekly review. What's the one thing he needs to change?`;

  return callDeepSeek(system, user);
}

module.exports = { getPlanningInsight, getDayReview, getWeeklyInsight };
