"""Offline build from OpenAI's original multilingual tiny checkpoint and BPE ranks."""
import base64
import hashlib
from pathlib import Path
import tempfile
import torch
from tokenizers import Tokenizer, models, decoders, pre_tokenizers
from transformers import WhisperConfig, WhisperForConditionalGeneration, WhisperTokenizerFast
from transformers.models.whisper.tokenization_whisper import LANGUAGES, bytes_to_unicode
from ctranslate2.converters import TransformersConverter

for name, digest in [('tiny.pt','65147644a518d12f04e32d6f3b26facc3f8dd46e5390956a9424a650c0ce22b9'),
                     ('vocab','b34b360dbb493e781e479794586d661700670d65564001f23024971d1f2fa126')]:
    if hashlib.sha256(Path(name).read_bytes()).hexdigest()!=digest:
        raise ValueError(name)
weights=torch.load('tiny.pt',weights_only=True,map_location='cpu')['model_state_dict']
model=WhisperForConditionalGeneration(WhisperConfig(vocab_size=51865,d_model=384,encoder_layers=4,
    decoder_layers=4,encoder_attention_heads=6,decoder_attention_heads=6,encoder_ffn_dim=1536,
    decoder_ffn_dim=1536,pad_token_id=50257,eos_token_id=50257,bos_token_id=50257,decoder_start_token_id=50258))
mapped={}
for key,value in weights.items():
    for a,b in [('blocks.','layers.'),('positional_embedding','embed_positions.weight'),
                ('token_embedding','embed_tokens'),('mlp_ln','final_layer_norm'),('mlp.0','fc1'),
                ('mlp.2','fc2'),('.ln_post.','.layer_norm.'),('.ln.','.layer_norm.'),
                ('.attn','.self_attn'),('cross_attn','encoder_attn'),('_ln.','_layer_norm.'),
                ('.query.','.q_proj.'),('.key.','.k_proj.'),('.value.','.v_proj.'),('.out.','.out_proj.')]:
        key=key.replace(a,b)
    mapped[key]=value
model.model.load_state_dict(mapped,strict=True)
model.tie_weights()
alphabet=bytes_to_unicode()
ranks={''.join(alphabet[b] for b in base64.b64decode(t)):int(i)
       for t,i in (line.split() for line in Path('vocab').read_text().splitlines() if line)}
merges=[]
for word,rank in ranks.items():
    for i in range(1,len(word)):
        a,b=word[:i],word[i:]
        if ranks.get(a,rank)<rank and ranks.get(b,rank)<rank:
            merges.append((a,b))
tok=Tokenizer(models.BPE(ranks,merges))
tok.pre_tokenizer=pre_tokenizers.ByteLevel(add_prefix_space=False)
tok.decoder=decoders.ByteLevel()
langs=[f'<|{k}|>' for k in list(LANGUAGES)[:99]]
tok.add_special_tokens(['<|endoftext|>','<|startoftranscript|>',*langs,'<|translate|>','<|transcribe|>',
                        '<|startoflm|>','<|startofprev|>','<|nospeech|>','<|notimestamps|>'])
tok.add_tokens([f'<|{n/50:.2f}|>' for n in range(1501)])
assert tok.token_to_id('<|0.00|>')==50364
model.generation_config.lang_to_id={t:tok.token_to_id(t) for t in langs}
with tempfile.TemporaryDirectory() as work:
    model.save_pretrained(work)
    WhisperTokenizerFast(tokenizer_object=tok,additional_special_tokens=langs).save_pretrained(work)
    TransformersConverter(work).convert('whisper',quantization='int8')
    tok.save('whisper/tokenizer.json')
