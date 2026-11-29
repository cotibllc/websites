// The Do the Next Thing coaching tips: the text of each approved email, and
// when each one reaches a reader.
//
// Text source: Mac vault COTIB-LLC/Products/Do-the-Next-Thing/
// 2026-11-17-DTNT-Email-Series-DRAFT-FOR-CHUCK.md, emails 1 to 3, approved by
// Chuck 2026-11-17 6:57 PM ET as written. Tip 1 was replaced on 2026-11-29
// (Chuck, 4:12 PM ET: "Approve the restart copy and email, and swap in the
// new blurb.") with line 3.4 "Lowest bar that counts." Tips 2 and 3 (prompts
// 3.1 and 4.3) and the bonus tip are unchanged. The email greeting
// ("Hi [first name],") is a mail merge field, so the emails and the archive
// leave it out and keep the rest.
//
// TIMING (Chuck, 2026-11-19): tips go out relative to each person's confirmed
// signup, not on calendar dates. delayDays is the number of days after the
// confirm click: Tip 1 on confirm (0), Tip 2 on day 3, Tip 3 on day 7, and a
// bonus tip on day 14 (Chuck, 2026-11-19; entry number 4 with bonus: true, shown
// as "Bonus tip", never "Tip 4"). api/dtnt/confirm.js sends Tip 1 right away and
// schedules every later tip with Resend's scheduled_at (Resend allows up to 30
// days ahead, so day 14 fits).
//
// PUBLIC PAGE: /do-the-next-thing/tips lists only each tip's title and when it
// arrives (Chuck, Nov 19, 2026). The tip bodies are used by the emails only.
// Nothing on that page depends on a date.

const TIPS = [
  {
    number: 1,
    delayDays: 0,
    slug: 'lowest-bar-that-counts',
    subject: "Missed a few days? Here's the way back in",
    // Public tips page title. Different from the subject on purpose (Chuck, 2026-11-29).
    archiveTitle: 'The lowest bar that counts',
    preview: 'No streak to lose. One 10-minute move.',
    promptName: 'The lowest bar that counts',
    blocks: [
      ['p', `You were doing the thing. Then a few days went by, maybe a week. Now it feels like you have to catch up before you're allowed to start again, so you don't start.`],
      ['p', `You don't have to catch up. There's no streak here to lose, and nobody is counting the days but you.`],
      ['p', `**The technique:** lower the bar. Your first day back doesn't have to be a good day. It just has to count. Pick the smallest piece of real work you'd still call progress, and do only that.`],
      ['p', `**The line to paste.** Put this into ChatGPT, Claude, Gemini, or any AI chat app and fill in the brackets:`],
      ['code', `I'm back on [the thing] after [gap] and I don't feel ready. Give me the lowest-bar version of today's work that still counts as real progress, doable in under 10 minutes. Tell me the move and the one thing I'll have when it's done.`],
      ['p', `**Example (illustrative, not a customer result).** You fill in "my portfolio site" and "two weeks." A reply might be: "Open the About page and rewrite its first sentence. Done means the new sentence is saved, even if it's rough." Your reply will vary.`],
      ['p', `If you get more than one move back, answer: "Too big. Smaller. One move, under 10 minutes, no research."`],
      ['p', `**Today:** start a 10-minute timer, do the one move, and stop when it ends. That's day one. It counts.`],
      ['p', `If you drift again, come back to this email. Same line, same 10 minutes.`],
      ['p', `Chuck`],
    ],
  },
  {
    number: 2,
    delayDays: 3,
    slug: 'follow-up-you-skipped',
    subject: 'The follow-up you skipped',
    promptName: 'No catch-up',
    blocks: [
      ['p', `You meant to follow up with a prospect last week. Now it's been two, and the message seems to need an apology and a paragraph of explanation. So it waits, and the wait makes it harder.`],
      ['p', `**The technique:** skip the catch-up. The gap feels big because you're trying to make up for it. Treat today as if the skip never happened and do one small move that puts you back in. Nobody is grading the gap but you.`],
      ['p', `**The prompt.** Paste it in and fill the brackets:`],
      ['code', `I skipped [the thing] for [how long]. Don't give me a catch-up plan. Give me one move under 10 minutes that puts me back in it today, as if the skip never happened. Tell me what to do and what proof I'll have when I'm done.`],
      ['p', `**Example (illustrative, not a customer result).** You fill in "following up with a prospect after sending a proposal" and "two weeks." A reply might be: "Find your original proposal email and reply to it with two sentences: ask if they had a chance to look it over, and offer one time to talk this week. Done means the reply is sent and sitting in that thread." Your reply will vary.`],
      ['p', `**Today:** use the prompt on the one follow-up you've been avoiding, and send it before your timer ends. Don't edit it a fourth time.`],
      ['p', `Chuck`],
    ],
  },
  {
    number: 3,
    delayDays: 7,
    slug: 'close-the-tabs',
    subject: 'Close the tabs, pick one',
    promptName: 'Close the tabs',
    blocks: [
      ['p', `You're building a side offer, and you have a decision to make: how to price it, what to call it, or which version to start with. You've got a dozen tabs open on it. Another article feels like it will finally settle things.`],
      ['p', `**The technique:** notice when research has turned into avoiding. Past a certain point, more reading doesn't help you decide. It just postpones it. The way out is to write your choice in one sentence, then take one small action that makes it real. You can change a decision later. You can't change one you never made.`],
      ['p', `**The prompt.** Paste it in and name your decision:`],
      ['code', `I've been researching [the decision] instead of making it. Tell me to close the research, then write my choice in one sentence, then take one 10-minute action that makes the choice real (send it, book it, write it, start it). Tell me exactly what that action is.`],
      ['p', `**Example (illustrative, not a customer result; the price is a placeholder).** You fill in "what to charge for my first fixed-price audit." A reply might be: "Close the tabs. Write one sentence: 'My first audit is $1,500, fixed.' Then email that number to one person who asked about it." Your reply will vary.`],
      ['p', `**Today:** close the research tabs, write your choice in one sentence where you'll see it, and do the one action. If you think you picked wrong, you can change it next week.`],
      ['p', `Chuck`],
    ],
  },
  {
    number: 4,
    bonus: true,
    delayDays: 14,
    slug: 'name-the-goal',
    subject: 'Bonus tip: Name the goal, not the step',
    // Shown on the public tips page under the "Bonus tip" label.
    archiveTitle: 'Name the goal, not the step',
    promptName: 'Name the goal',
    // Optional credit, approved by Chuck 2026-11-19. Rendered above the footer in the email only.
    credit: {
      text: 'The goal-first idea here comes from Lauren (@poteto): ',
      url: 'https://x.com/poteto/status/2123159537016533493',
    },
    blocks: [
      ['p', `You're setting up an intake form for a new client. You've renamed the fields, reordered the questions, and picked a font. It still hasn't gone out, and you couldn't say why it needs one more pass.`],
      ['p', `**The technique:** name the goal, not the step. A step is something you do on the way. The goal is what you want to be true when it's all over. When you can only describe the step, it's easy to keep working on it and call that progress. So say the result first, in one sentence, then let your AI check whether the step you keep polishing is even the next one.`],
      ['p', `**The prompt.** Paste this into your AI chat, then fill the brackets and dump what you know, in any order:`],
      ['code', `I keep working on [the step] and haven't reached [the result it's for]. Here is how I think it goes, in no order: [dump what you know]. First, state the goal in one sentence: what is true when this is finished. Second, say the steps back to me in plain words so I can correct you. Third, tell me what I haven't told you that you'd need to know. Then give me ONE move under 10 minutes toward the goal, and what done looks like. Don't start the work itself yet.`],
      ['p', `**Example (illustrative, not a customer result).** You fill in "the client intake form" and "a signed form back from a new client," then paste a messy list. A reply might be: "Goal: a new client has sent back the form, so you can start. Your steps as I read them: write the questions, format the form, send it. You haven't said who gets it or when you need it back. Move: send the current version to one client today with a one-line note, and write the date you need it back. Done means the email is sent." Your reply will vary.`],
      ['p', `If the reply starts doing the work instead, answer: "Not yet. Goal, steps, what's missing, then one move."`],
      ['p', `**Today:** pick the one thing you keep polishing and write what it's for in one sentence before you open it again. Run the prompt, do the one move, and stop when the 10-minute timer ends. A good-enough version that goes out beats a perfect one that doesn't.`],
      ['p', `Chuck`],
    ],
  },
];

const DAY_MS = 24 * 60 * 60 * 1000;

// When a tip should be delivered, in ms since the epoch, given the moment the
// reader confirmed. Tip 1 (delayDays 0) is the confirm moment itself.
function sendAtMs(confirmedAtMs, tip) {
  return confirmedAtMs + tip.delayDays * DAY_MS;
}

module.exports = { TIPS, DAY_MS, sendAtMs };
