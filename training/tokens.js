import { readFile } from 'node:fs/promises';
import { getLlama, QwenChatWrapper } from 'node-llama-cpp';
import { systemVoice } from '../character.js';
import { starterModel } from '../public/data.js';
import { prepare } from '../engine.js';

const modelPath = await prepare();
const llama = await getLlama({ gpu: false, build: 'never', skipDownload: true });
try {
  const model = await llama.loadModel({ modelPath });
  const template = new QwenChatWrapper({ thoughts: 'discourage' });
  const rows = JSON.parse(await readFile(new URL('./examples.json', import.meta.url)));
  const name = model.tokenize('Psycho');
  const end = model.tokenize('<|im_end|>', true);
  if (name.length !== 2 || end.length !== 1) throw Error('Unexpected starter tokenizer.');
  const examples = rows.map(({ question, reply, excerpts, intro = false, otherPerson = false }) => {
    const system = systemVoice({ modelName: starterModel.name, grounded: !!excerpts });
    const prompt = excerpts ? 'Excerpts:\n' + excerpts.join('\n\n') + '\n\nQuestion: ' + question : question;
    const { contextText } = template.generateContextState({chatHistory:[
      {type:'system', text:system}, {type:'user', text:prompt}, {type:'model', response:[]}
    ]});
    const prefix = contextText.tokenize(model.tokenizer);
    const answer = [...model.tokenize(reply), ...end];
    return { prefix, answer, intro, otherPerson };
  });
  console.log(JSON.stringify({ examples, name, end: end[0] }));
} finally {
  await llama.dispose();
}
