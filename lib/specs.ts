import type { Kind } from "./read-paper";

/** What each working model is called in papers, and the paper's word for each plain word on its page. Every row describes the copy that runs here, checked against its code. */
export const SPECS: Record<Kind, { known: string; terms: [string, string][] }> = {
  transformer: {
    known: "a Transformer",
    terms: [
      ["Letters looking at letters", "Self-attention"],
      ["Heads", "Attention heads"],
      ["Knows the order", "Positional encoding"],
      ["Shortcuts", "Residual connections"],
      ["Letter", "Token"],
    ],
  },
  convolutional: {
    known: "a convolutional neural network (CNN)",
    terms: [
      ["Layers", "Convolutional layers with 3 by 3 filters"],
      ["Shortcuts", "Residual, or skip, connections"],
      ["Halving the picture", "Downsampling"],
    ],
  },
  unet: {
    known: "a U-Net",
    terms: [
      ["Levels down", "Downsampling steps of the encoder"],
      ["Shortcuts across", "Skip connections from encoder to decoder"],
      ["Colouring each dot", "Segmentation: one label for every pixel"],
    ],
  },
  diffusion: {
    known: "a denoising diffusion model",
    terms: [
      ["Adding noise step by step", "Forward process"],
      ["Saying which noise was added", "Noise prediction"],
      ["Walking back to the shape", "Reverse process, or sampling"],
      ["Steps it may take", "Sampling steps"],
    ],
  },
  graph: {
    known: "a graph convolutional network (GCN)",
    terms: [
      ["Members and friendships", "Nodes and edges"],
      ["Listening to friends", "Message passing"],
      ["Layers of listening", "Graph convolution layers"],
      ["Busy friends count for less", "Degree normalisation"],
    ],
  },
  gan: {
    known: "a generative adversarial network (GAN)",
    terms: [
      ["Forger", "Generator"],
      ["Judge", "Discriminator"],
      ["Who practises", "Which of the two is trained"],
    ],
  },
  recurrent: {
    known: "a recurrent neural network (RNN), plain or LSTM",
    terms: [
      ["Plain", "Simple recurrent network"],
      ["LSTM", "Long short-term memory: gates decide what to keep"],
      ["Letters to wait", "Sequence length"],
      ["Blame", "Gradient, passed back through time"],
    ],
  },
  autoencoder: {
    known: "an autoencoder, and with similar codes kept close a variational autoencoder (VAE)",
    terms: [
      ["Numbers it may use", "Size of the latent code, the bottleneck"],
      ["Squeezing and drawing back", "Encoder and decoder"],
      ["Similar codes close", "The variational rule: noise on each code and a pull to the middle"],
    ],
  },
  agent: {
    known: "an agent loop: observe, decide, act",
    terms: [
      ["A radar tool", "Tool use"],
      ["Memory", "State kept between steps"],
      ["Planning", "Planning before acting"],
    ],
  },
  network: {
    known: "a multilayer perceptron (MLP), trained by backpropagation",
    terms: [
      ["Neurons", "Hidden units"],
      ["The bent line", "Decision boundary"],
      ["Rounds of practice", "Training steps"],
      ["New points sorted correctly", "Test accuracy"],
    ],
  },
  experts: {
    known: "a mixture of experts",
    terms: [
      ["Experts", "Experts: here each makes one straight cut, a linear classifier"],
      ["Router", "Gating network"],
    ],
  },
  words: {
    known: "word embeddings, as in word2vec",
    terms: [
      ["Map of words", "Embedding space: here three numbers for each word"],
      ["Keeping the same company", "Appearing in the same contexts"],
      ["How it learns", "Skip-gram: guess the words up to two places away"],
    ],
  },
  trying: {
    known: "Q-learning, a kind of reinforcement learning",
    terms: [
      ["Prizes", "Rewards"],
      ["What it expects from a move", "Q-value"],
      ["New moves", "Exploration rate, epsilon: 0, 0.7 or 1"],
      ["Character", "Discount factor, gamma: 0.95 or 0.5"],
    ],
  },
  memory: {
    known: "a Hopfield network",
    terms: [
      ["Rule from 1982", "Classical Hopfield network"],
      ["Rule from 2020", "Modern Hopfield network"],
      ["Memories", "Stored patterns"],
      ["The whole from a part", "Pattern completion"],
    ],
  },
  ring: {
    known: "consistent hashing",
    terms: [
      ["Ring", "Consistent hashing"],
      ["Count the servers", "Modulo hashing: the key's number mod the server count"],
      ["Places each", "Virtual nodes for each server"],
      ["Keys that had to move", "Remapped keys"],
    ],
  },
  leader: {
    known: "leader election, here as in Raft without the log",
    terms: [
      ["Round", "Term"],
      ["Asking for votes", "Becoming a candidate after an election timeout"],
      ["More than half of all servers", "Majority, or quorum"],
      ["Room cut in two", "Network partition"],
    ],
  },
  balance: {
    known: "load balancing",
    terms: [
      ["At random", "Random"],
      ["Take turns", "Round robin"],
      ["Shorter of two", "Power of two choices"],
      ["Shortest line", "Join the shortest queue, or least connections"],
      ["The unluckiest 1 in 20", "95th percentile, or tail latency"],
    ],
  },
  cache: {
    known: "caching",
    terms: [
      ["Fast memory", "Cache"],
      ["Answered from fast memory", "Cache hit; the share is the hit rate"],
      ["Which page is dropped", "Eviction: here the least recently used page (LRU)"],
      ["A few favourites", "Zipf-like popularity: the n-th favourite is wanted 1/n as often"],
    ],
  },
  pack: {
    known: "bin packing, the core of cluster scheduling",
    terms: [
      ["First that fits", "First fit"],
      ["Tightest fit", "Best fit"],
      ["Emptiest", "Worst fit"],
      ["Free room no job can use", "Fragmentation"],
      ["Jobs leave a broken machine", "Rescheduling"],
    ],
  },
  split: {
    known: "parallel processing, here as in MapReduce",
    terms: [
      ["Pieces", "Tasks"],
      ["Must go one at a time", "Serial part, as in Amdahl's law"],
      ["A slow worker", "Straggler"],
      ["Do it twice", "Speculative execution, or backup tasks"],
      ["Given out again", "Re-execution after a worker fails"],
    ],
  },
  search: {
    known: "approximate nearest-neighbour search with an inverted file index (IVF)",
    terms: [
      ["Notes", "Vectors, or embeddings"],
      ["Piles", "Clusters made ahead of time with k-means"],
      ["Piles it opens", "Probes, often written nprobe"],
      ["Found of the closest", "Recall"],
    ],
  },
  copies: {
    known: "replication",
    terms: [
      ["Copies of each file", "Replication factor"],
      ["A lost copy is made again", "Re-replication, or repair"],
      ["Lost for good", "Data loss: no replica left"],
    ],
  },
  order: {
    known: "cache blocking, or loop tiling, for matrix multiplication",
    terms: [
      ["Grid", "Matrix"],
      ["School way", "Loop order i, j, k"],
      ["Row by row", "Loop order i, k, j"],
      ["In tiles", "Blocked multiplication, in 4 by 4 blocks"],
      ["Waiting for the slow memory", "Cache miss"],
    ],
  },
  batch: {
    known: "dynamic batching in model serving",
    terms: [
      ["Most it answers at once", "Maximum batch size"],
      ["Arrival to answer", "Latency"],
      ["Chip", "Accelerator, such as a GPU"],
    ],
  },
  shrink: {
    known: "quantization and pruning",
    terms: [
      ["Bits for each number", "Bit width, or precision"],
      ["Rounding to fewer values", "Uniform quantization"],
      ["Connections cut", "Magnitude pruning: the smallest weights become zero"],
      ["Practise again", "Fine-tuning after pruning"],
    ],
  },
};
