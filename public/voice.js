// Keep model selection and saved notes accurate. Let the model introduce itself.
// Substantive prompts go through the model's system voice in character.js.
export function directAnswer(question, model, memory) {
  const key = question.trim().toLowerCase().replace(/[.!?…]+$/, '').trim();
  if (/^(hi|hey|hello|yo)(,? psycho)?$/.test(key)) {
    return 'I’m listening. Give me the messy version. We’ll sort out what matters.';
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
