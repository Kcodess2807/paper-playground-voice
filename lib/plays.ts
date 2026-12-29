import clip from "../papers/clip/play.json";
import ddim from "../papers/ddim/play.json";
import densenet from "../papers/densenet/play.json";
import dit from "../papers/dit/play.json";
import efficientnet from "../papers/efficientnet/play.json";
import gpt3 from "../papers/gpt-3/play.json";
import instructgpt from "../papers/instructgpt/play.json";
import lora from "../papers/lora/play.json";
import mae from "../papers/mae/play.json";
import mobilenetv2 from "../papers/mobilenetv2/play.json";
import seq2seq from "../papers/seq2seq/play.json";
import swin from "../papers/swin/play.json";
import alexnet from "../papers/alexnet/play.json";
import transformer from "../papers/attention-is-all-you-need/play.json";
import bert from "../papers/bert/play.json";
import convnext from "../papers/convnext/play.json";
import gcn from "../papers/gcn/play.json";
import mobilenet from "../papers/mobilenet/play.json";
import resnet from "../papers/resnet/play.json";
import unet from "../papers/u-net/play.json";
import vgg from "../papers/vgg/play.json";
import vit from "../papers/vision-transformer/play.json";
import dropout from "../papers/dropout/play.json";
import luongAttention from "../papers/luong-attention/play.json";
import fasterRCnn from "../papers/faster-r-cnn/play.json";
import senet from "../papers/senet/play.json";
import maskRCnn from "../papers/mask-r-cnn/play.json";
import groupnorm from "../papers/groupnorm/play.json";
import gpt1 from "../papers/gpt-1/play.json";
import gin from "../papers/gin/play.json";
import biggan from "../papers/biggan/play.json";
import transformerXl from "../papers/transformer-xl/play.json";
import bart from "../papers/bart/play.json";
import albert from "../papers/albert/play.json";
import sentenceBert from "../papers/sentence-bert/play.json";
import electra from "../papers/electra/play.json";
import longformer from "../papers/longformer/play.json";
import detr from "../papers/detr/play.json";
import nerf from "../papers/nerf/play.json";
import ddpm from "../papers/ddpm/play.json";
import deit from "../papers/deit/play.json";
import deepCompression from "../papers/deep-compression/play.json";
import wanda from "../papers/wanda/play.json";
import indicwav2vec from "../papers/indicwav2vec/play.json";
import indicbert from "../papers/indicbert/play.json";
import indictrans2 from "../papers/indictrans2/play.json";
import indicTts from "../papers/indic-tts/play.json";
import bitnet from "../papers/bitnet/play.json";
import t5 from "../papers/t5/play.json";
import roberta from "../papers/roberta/play.json";
import llama from "../papers/llama/play.json";
import switchTransformer from "../papers/switch-transformer/play.json";
import flamingo from "../papers/flamingo/play.json";
import groupedQueryAttention from "../papers/grouped-query-attention/play.json";
import stylegan from "../papers/stylegan/play.json";
import vqVae from "../papers/vq-vae/play.json";
import classifierFreeGuidance from "../papers/classifier-free-guidance/play.json";
import googlenet from "../papers/googlenet/play.json";
import batchnorm from "../papers/batchnorm/play.json";
import latentDiffusion from "../papers/latent-diffusion/play.json";
import darwinGodelMachine from "../papers/darwin-godel-machine/play.json";
import deepseekR1 from "../papers/deepseek-r1/play.json";
import loopedTransformer from "../papers/looped-transformer/play.json";
import { PlaySchema } from "./play";

/** Every paper with a playground of its own, oldest first. */
export const PLAYS = [
  alexnet,
  vgg,
  seq2seq,
  unet,
  resnet,
  densenet,
  gcn,
  mobilenet,
  transformer,
  mobilenetv2,
  bert,
  efficientnet,
  gpt3,
  ddim,
  vit,
  clip,
  swin,
  lora,
  mae,
  convnext,
  instructgpt,
  dit,
  dropout,
  luongAttention,
  fasterRCnn,
  senet,
  maskRCnn,
  groupnorm,
  gpt1,
  gin,
  biggan,
  transformerXl,
  bart,
  albert,
  sentenceBert,
  electra,
  longformer,
  detr,
  nerf,
  ddpm,
  deit,
  deepCompression,
  wanda,
  bitnet,
  t5,
  roberta,
  llama,
  switchTransformer,
  flamingo,
  groupedQueryAttention,
  stylegan,
  vqVae,
  classifierFreeGuidance,
  googlenet,
  batchnorm,
  latentDiffusion,
  loopedTransformer,
  darwinGodelMachine,
  deepseekR1,
  indicwav2vec,
  indicbert,
  indictrans2,
  indicTts,
]
  .map((p) => PlaySchema.parse(p))
  .sort((a, b) => a.year - b.year);
