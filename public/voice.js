// Keep explicit identity and memory questions accurate even on the tiny model.
// Substantive prompts go through the model's system voice in character.js.
export function directAnswer(question, model, memory) {
  const key = question.trim().toLowerCase().replace(/[.!?…]+$/, '').trim();
  if (/^(hi|hey|hello|yo)(,? psycho)?$/.test(key)) {
    return 'I’m listening. Give me the messy version. We’ll sort out what matters.';
  }
  if (/^(who are you|what(?:'s|’s| is) your name|introduce yourself)$/.test(key)) {
    return 'I’m Psycho. I run locally, follow the evidence, and call out the gaps. Give me a problem worth picking apart.';
  }
  if (/^(what model are you( using)?|which model are you( using)?|what is your model)$/.test(key)) {
    return 'I’m Psycho. Under the hood today: ' + model + '.';
  }
  if (/^(what do you remember( about me)?|show (my |your )?memory)$/.test(key)) {
    return memory ? 'Here’s what you put on record.\n\n' + memory
      : 'Nothing on record. Open Memory to tell me what to keep across chats.';
  }
  if (/^(thanks|thank you|thanks psycho)$/.test(key)) return 'Anytime. What’s next?';
  return '';
}
