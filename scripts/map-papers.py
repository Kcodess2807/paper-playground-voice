"""Builds data/map.json, the globe of papers: python scripts/map-papers.py FOLDER

FOLDER holds meta*.xml (arXiv's answers for the ids below), alexnet_toronto.txt, and one <id>.txt per paper with its PDF's text.
A link means: the first paper's own reference list names the second. Nothing else is used, so every link can be checked by opening the paper.
A paper whose text we could not get still receives links from papers that name it, but gives none.
The texts are fetched afresh for a run and not every one can be had again, so a link already in data/map.json is kept: it was read from the paper in an earlier run.
"""
import glob, html, json, os, re, sys, unicodedata
import numpy as np
folder = sys.argv[1]
bare = lambda s: re.sub(r"[^a-z0-9]", "", unicodedata.normalize("NFKD", s).lower())
TOPICS = ["Seeing", "Language", "Making pictures", "Graphs", "Learning by trying", "Training better", "Early ideas", "Sound", "Science", "Tables and forecasts", "Looking inside", "Many machines", "Running a site", "Agent systems", "Fast maths and chips", "Model-building tools", "Smaller, faster models"]
SAY = {k: (int(t), s) for k, t, s in (l.split("|") for l in """alexnet|0|Won the big photo contest of 2012 and made everyone look at neural networks again.
1301.3781|1|Turns words into numbers, so that words with similar meanings end up close together.
1312.5602|4|One program learned to play seven Atari games just by watching the screen.
1312.6114|2|Squeezes a picture into a few numbers, then draws new ones from them.
1406.2661|2|Two networks compete: one makes fakes, the other tries to spot them.
1409.0473|1|Lets a translator look back at the words that matter. The start of attention.
1409.1556|0|Stacks many tiny windows and shows that deeper networks see better.
1409.3215|1|One network reads a sentence, a second one writes the translation.
1409.4842|0|Looks at a photo through several window sizes at once, with little work.
1411.4038|0|Names every single dot in a photo, not just the photo as a whole.
1412.3555|1|Compares memory cells that help a network remember earlier words.
1412.6980|5|The way most networks are trained: every number gets its own step size.
1502.03167|5|Keeps the numbers inside a network in a steady range, so it learns faster.
1502.05477|4|Improves an AI's behaviour in small, safe steps.
1503.02531|5|A small network learns by copying a large one.
1503.03585|2|Destroy a picture with noise, then learn to undo it. The seed of today's image makers.
1505.04597|0|Outlines cells in microscope pictures by shrinking the picture and growing it back.
1506.01497|0|Finds the objects in a photo and draws a box around each one.
1506.02640|0|Finds all objects in a single look, fast enough for live video.
1511.06434|2|Made picture-forging networks stable enough to be useful.
1512.03385|0|A shortcut around every block lets networks grow very deep.
1602.01783|4|Many copies of a player practise at the same time and share what they learn.
1607.06450|5|Steadies the numbers inside a network, one example at a time.
1608.06993|0|Every layer gets to see what all the layers before it found.
1609.02907|3|Papers, people or places learn from whatever they are linked to.
1611.07004|2|Turns one kind of picture into another, such as a sketch into a photo.
1701.06538|5|A huge network where only a few expert parts wake up for each word.
1701.07875|2|A calmer way to train two competing networks.
1703.06870|0|Finds each object and traces its exact outline.
1703.10593|2|Turns horses into zebras without ever seeing a matching pair.
1704.01212|3|One recipe behind many graph networks: neighbours pass each other messages.
1704.04861|0|Splits the work in two steps, so that seeing fits on a phone.
1706.02216|3|Learns how to describe a node it has never met, from its neighbours.
1706.03762|1|Words look straight at each other, all at once. Chatbots grew out of this.
1707.06347|4|Learns by trying, but never changes its behaviour too much at once.
1710.10903|3|Neighbours in a graph get different amounts of attention.
1712.01815|4|Taught itself chess, shogi and Go by playing against itself.
1801.04381|0|A lighter building block for seeing on phones.
1802.05365|1|Gives a word a different meaning in each sentence.
1810.04805|1|Learns language by filling in hidden words.
1812.04948|2|Draws faces of people who don't exist, with control over the style.
1905.11946|0|Grows a network in depth, width and picture size together.
1907.11692|1|BERT again, trained longer and on more text.
1910.10683|1|Treats every language task as text in, text out.
2001.08361|5|Bigger models improve in a way you can predict.
2002.05709|0|Learns to see without labels, by matching two views of one photo.
2005.11401|1|Looks facts up before it answers.
2005.14165|1|GPT-3: a model so large that a few examples are enough to teach it a task.
2006.11239|2|Starts from pure noise and cleans it up, step by step, into a picture.
2010.02502|2|Makes the same pictures from noise in far fewer steps.
2010.11929|0|Cuts a photo into pieces and reads them like words.
2103.00020|0|Learns from photos and their captions, so it can name things it was never taught.
2103.14030|0|Lets pieces of a photo look at each other inside small, shifting windows.
2106.09685|5|Teaches a large model something new by training only a small add-on.
2111.06377|0|Hides most of a photo and learns to fill in the rest.
2112.10752|2|Makes pictures in a squeezed space, which saves a lot of work. Stable Diffusion.
2201.03545|0|Brings the classic picture network up to date, one step at a time.
2201.11903|1|Asking a model to show its steps helps it reason.
2203.02155|1|Teaches a chatbot to follow instructions, using people's feedback.
2203.15556|5|For the same work, a smaller model with more text wins.
2205.14135|5|The same attention, arranged so that computers can do it faster.
2210.03629|1|Thinks, looks something up, then thinks again.
2212.09748|2|Swaps the U-Net inside an image maker for a transformer.
2302.04761|1|A model teaches itself when to use a calculator or a search engine.
2302.13971|1|Strong language models trained only on public text.
2304.02643|0|Point at anything in a photo and it cuts it out.
2305.16291|4|Explores Minecraft by itself, writing down new skills as it goes.
2305.18290|1|A simpler way to teach a model which answers people prefer.
2312.00752|1|Reads long texts without every word looking at every other word.
2401.04088|1|Eight experts share the work, two at a time.
2501.12948|1|Learns to reason by trying, with rewards for right answers.""".splitlines())}
SHORT = dict(l.split("|") for l in """alexnet|AlexNet
1301.3781|word2vec
1312.5602|Atari player
1312.6114|VAE
1406.2661|GAN
1409.0473|First attention
1409.1556|VGG
1409.3215|Seq2seq
1409.4842|GoogLeNet
1411.4038|FCN
1412.3555|GRU
1412.6980|Adam
1502.03167|BatchNorm
1502.05477|TRPO
1503.02531|Distillation
1503.03585|First diffusion
1505.04597|U-Net
1506.01497|Faster R-CNN
1506.02640|YOLO
1511.06434|DCGAN
1512.03385|ResNet
1602.01783|A3C
1607.06450|LayerNorm
1608.06993|DenseNet
1609.02907|GCN
1611.07004|pix2pix
1701.06538|Mixture of experts
1701.07875|WGAN
1703.06870|Mask R-CNN
1703.10593|CycleGAN
1704.01212|Message passing
1704.04861|MobileNet
1706.02216|GraphSAGE
1706.03762|Transformer
1707.06347|PPO
1710.10903|GAT
1712.01815|AlphaZero
1801.04381|MobileNetV2
1802.05365|ELMo
1810.04805|BERT
1812.04948|StyleGAN
1905.11946|EfficientNet
1907.11692|RoBERTa
1910.10683|T5
2001.08361|Scaling laws
2002.05709|SimCLR
2005.11401|RAG
2005.14165|GPT-3
2006.11239|DDPM
2010.02502|DDIM
2010.11929|Vision Transformer
2103.00020|CLIP
2103.14030|Swin
2106.09685|LoRA
2111.06377|MAE
2112.10752|Stable Diffusion
2201.03545|ConvNeXt
2201.11903|Chain of thought
2203.02155|InstructGPT
2203.15556|Chinchilla
2205.14135|FlashAttention
2210.03629|ReAct
2212.09748|DiT
2302.04761|Toolformer
2302.13971|LLaMA
2304.02643|Segment Anything
2305.16291|Voyager
2305.18290|DPO
2312.00752|Mamba
2401.04088|Mixtral
2501.12948|DeepSeek-R1""".splitlines())
# Added from research/reports/AI paper pool expansion.md, the systems papers from research/research_notes/Systems and agent infra pool, and the inference papers from research/research_notes/AI inference engineering pool, and the later rounds in research/reports: id | topic | the small model it opens, if one of ours truly fits | short name | what it does.
KIND = {}
for l in """perceptron|6||Perceptron|A machine that learns to sort things into two groups by correcting itself after each mistake.
dropout|5|network|Dropout|Switches off random parts during practice, so the network can't lean on any single one.
hopfield|6|memory|Hopfield network|Stores patterns as memories and recalls a whole one from a damaged piece.
mcculloch-pitts|6||First artificial neuron|Shows that simple on-off units, wired together, can work out any logic.
universal-approximation|6|network|Universal approximation|Proves that one hidden layer, if wide enough, can match any continuous curve as closely as you like.
relu|5|network|ReLU|A simpler on-off rule for each unit, which lets deep networks learn well.
momentum|5|network|Momentum|Shows that a careful start and a steady push in one direction are enough to train deep networks.
1412.6572|10|convolutional|Adversarial examples|Changes a photo so slightly you can't see it, and the network gets it badly wrong.
1912.02292|10|network|Double descent|As a model grows, its mistakes fall, rise, then fall again. More data can even hurt.
1803.03635|10|network|Lottery ticket|Inside a big network hides a small one that can learn the task just as well alone.
2201.02177|10|transformer|Grokking|A small network memorises its examples, then much later suddenly gets the rule.
deep-autoencoder|6|autoencoder|Deep autoencoder|Squeezes data through a narrow middle and rebuilds it, after training one layer at a time.
elman|6|recurrent|Elman network|A network with a short memory of its last step, which finds patterns in time.
1502.01852|5|network|He initialisation|Chooses the starting numbers so that very deep networks can begin to learn.
1711.05101|5|network|AdamW|Fixes the way Adam keeps its numbers small, so models do better on new examples.
1803.08494|5|convolutional|GroupNorm|Steadies a network's numbers in small groups, so it works even with few examples at a time.
2209.10652|10|autoencoder|Superposition|Shows how a small network packs in more ideas than it has neurons.
monosemanticity|10|autoencoder|Monosemanticity|Pulls a language model's tangled neurons apart into features people can read.
1610.02391|10|convolutional|Grad-CAM|Highlights the part of a photo that made the network give its answer.
1703.03400|5||MAML|Trains a model so that it can pick up a new task from a few examples.
1806.07572|10|network|Neural tangent kernel|Shows that a very wide network learns like a much simpler method that can be worked out exactly.
gpt-2|1|transformer|GPT-2|Trained only to guess the next word, it writes whole passages and tries tasks it was never taught.
1508.07909|1||Byte-pair encoding|Cuts rare words into smaller pieces, so a translator can handle words it has never seen.
glove|1|words|GloVe|Turns words into numbers by counting how often words appear together.
gpt-1|1|transformer|GPT-1|First learns from lots of plain text, then gets a little training for each task.
bengio-2003|1|words|First neural language model|Guesses the next word with a network, and learns a set of numbers for every word.
2104.09864|1|transformer|Rotary positions|Tells a model where each word sits by turning its numbers through an angle.
1508.04025|1|transformer|Luong attention|Simpler ways for a translator to look back at the words that matter.
1901.02860|1|transformer|Transformer-XL|Lets a model keep using what it read before its current window of text.
1910.13461|1|transformer|BART|Learns by repairing text that was scrambled or had gaps, which helps it write summaries.
1908.10084|1||Sentence-BERT|Turns whole sentences into numbers, so similar ones can be found fast.
1902.00751|5|transformer|Adapters|Teaches a big model a new task by adding tiny trainable parts between its layers.
1910.01108|1|transformer|DistilBERT|A smaller, faster BERT that learned from the full-size one.
2003.10555|1|transformer|ELECTRA|Learns by spotting which words in a sentence were swapped for fakes.
1801.06146|1|recurrent|ULMFiT|Trains one language model on general text, then adjusts it in careful steps for a new task.
2004.04906|1||Dense retrieval|Finds the passages that answer a question by comparing meanings, not matching words.
2203.11171|1||Self-consistency|Asks the model the same question many times and takes the most common answer.
2211.17192|5||Speculative decoding|A small model drafts the next words and the big one checks them, which saves time.
2305.14314|5||QLoRA|Stores a big model in less memory, then teaches it through a small add-on.
2107.03374|1|transformer|Codex|A language model trained further on public code, which writes programs from a description.
1909.11942|1|transformer|ALBERT|A lighter BERT whose layers share the same numbers.
2407.21783|1|transformer|Llama 3|A family of open language models that also write code and use tools.
1607.04606|1|words|fastText|Builds a word's numbers from its pieces, so it copes with rare and new words.
2004.05150|1|transformer|Longformer|Reads long documents by letting each word look mostly at its neighbours.
2405.04517|1|recurrent|xLSTM|Updates the classic memory network of the 1990s to compete with today's language models.
2502.09992|1||LLaDA|Writes by filling in hidden words step by step, the way image makers clean up noise.
2510.04871|1||Tiny Recursive Model|A tiny network that solves hard puzzles by improving its own answer again and again.
2510.25741|1|transformer|Looped transformer|Sends each word through the same layers several times, so a small model thinks longer.
lenet-5|0|convolutional|LeNet-5|Reads handwritten digits by sliding small windows over the picture.
2003.08934|0|network|NeRF|Learns a 3D scene from a set of photos, then shows it from any new angle.
2005.12872|0|transformer|DETR|Finds every object in a photo in one go, using a transformer.
1911.05722|0||MoCo|Learns to see without labels, by matching views of a photo against a large, slowly updated memory.
1708.02002|0||RetinaNet|Makes an object finder spend its effort on hard cases, not the easy background.
1612.00593|0||PointNet|Recognises 3D shapes straight from a loose cloud of points.
1504.08083|0||Fast R-CNN|Looks at the photo once and reuses that work for every box it checks.
1606.00915|0|unet|DeepLab|Names every dot in a photo using windows with gaps, to take in more at once.
1709.01507|0|convolutional|SENet|Lets a network turn each of its channels up or down for every photo.
neocognitron|0|convolutional|Neocognitron|An early layered network that still recognises a pattern after it shifts position.
1506.02025|0|convolutional|Spatial transformer|Lets a network straighten or zoom its input before reading it.
2012.12877|0|transformer|DeiT|Trains a vision transformer without a huge photo collection, helped by a teacher network.
1710.09829|0|convolutional|Capsule networks|Groups neurons into capsules that agree on which parts make up a whole.
1812.03982|0||SlowFast|Watches video at two speeds: slowly for what is there, quickly for how it moves.
2003.12039|0|recurrent|RAFT|Works out how every dot moves between two video frames, refining its guess in rounds.
2408.00714|0|transformer|SAM 2|Point at anything in a video and it follows it and cuts it out.
q-learning|4||Q-learning|Learns by trial and error how good each choice is in each situation.
td-learning|4||TD learning|Learns to predict by comparing each guess with the next one, without waiting for the end.
reinforce|4|agent|REINFORCE|After a reward, makes the choices that led to it a little more likely.
1801.01290|4||Soft Actor-Critic|Learns to control a body while keeping its actions as varied as it can.
1509.02971|4||DDPG|Brings the Atari player's ideas to smooth actions, such as steering.
alphago-zero|4||AlphaGo Zero|Learned Go from nothing but games against itself.
1911.08265|4||MuZero|Plans ahead in games without being told the rules.
uct|4||Tree search (UCT)|Plans by trying out moves, spending more tries on the ones that look best.
1509.06461|4||Double DQN|Stops a game-playing agent from being too hopeful about its moves.
1506.02438|4|agent|GAE|A steadier way to tell an agent how much better an action was than usual.
1710.02298|4||Rainbow|Combines six improvements to the Atari player into one agent.
2301.04104|4||DreamerV3|Learns a model of its world and practises inside it, with one setup for many tasks.
2106.01345|4|transformer|Decision Transformer|Treats acting as writing: ask for a score, and it predicts the moves that reach it.
1707.01495|4||Hindsight replay|Learns from failures by pretending that where it ended up was the goal.
2006.04779|4||Conservative Q-learning|Learns from recorded play alone, staying cautious about moves it never saw.
2307.15818|4|transformer|RT-2|A model that reads and sees is taught to write robot actions as text.
2305.10601|1||Tree of Thoughts|Lets a model explore several lines of thought, and go back when one fails.
1711.00937|2|autoencoder|VQ-VAE|Squeezes a picture into a short list of code words from a learned dictionary.
2011.13456|2|diffusion|Score SDE|Shows that adding noise and removing it is one smooth process you can run backwards.
1609.03499|7||WaveNet|Makes speech one tiny slice of sound at a time.
1601.06759|2||PixelRNN|Paints a picture one dot at a time, each guessed from the dots before.
2212.04356|7||Whisper|Turns speech into text in many languages, after learning from a huge amount of audio from the web.
ctc|7|recurrent|CTC|Lets a network learn speech-to-text without being told when each sound happens.
1605.08803|2||RealNVP|Reshapes simple noise into pictures with steps that can be run backwards exactly.
2210.02747|2|diffusion|Flow Matching|Learns a direct path from noise to picture, which is simpler to train.
2006.11477|7|transformer|wav2vec 2.0|Learns speech from raw audio by guessing hidden parts, so it needs little labelled speech.
1907.05600|2|diffusion|Score matching|Learns which way is less noisy, and follows it to turn noise into a picture.
2204.06125|2|diffusion|DALL-E 2|Turns a caption into a picture by way of a meaning that pictures and text share.
2102.12092|2|transformer|DALL-E|Writes a picture as a string of code words, straight after the caption.
2012.09841|2|autoencoder|VQGAN|Sharper code words for pictures, so a transformer can compose large images.
1809.11096|2|gan|BigGAN|Scales up two competing networks to make detailed, varied photos.
1411.1784|2|gan|Conditional GAN|Tell the forger what to draw, such as which digit, and it draws that.
2206.00364|2|diffusion|EDM|Untangles the design choices of image makers, and gets better pictures in fewer steps.
2304.08485|0||LLaVA|Connects a vision model to a chatbot, so you can talk about a picture.
2204.14198|0|transformer|Flamingo|Learns a new picture task from a few examples shown in the prompt.
2205.11487|2|diffusion|Imagen|Shows that a bigger text reader helps more than a bigger painter.
2302.05543|2|unet|ControlNet|Steers an image maker with a sketch, a pose or an outline.
2303.01469|2|diffusion|Consistency models|Jumps from noise to a picture in one step, not hundreds.
2403.03206|2|diffusion|Stable Diffusion 3|Pairs straight noise-to-picture paths with a transformer that reads text and image together.
2404.02905|2|transformer|VAR|Draws a picture from coarse to fine, a whole level of detail at a time.
alphafold-2|8||AlphaFold 2|Predicts the 3D shape of a protein from its chain of building blocks.
1603.02754|9||XGBoost|Builds many small decision trees, each fixing the mistakes of the ones before.
1403.6652|3|words|DeepWalk|Takes random walks through a network and reads them like sentences.
1810.00826|3|graph|GIN|Asks what graph networks can and cannot tell apart, and builds one as sharp as possible.
1806.07366|8|network|Neural ODEs|A network with no fixed layers: its data flows through smoothly, as in physics.
1607.00653|3|words|node2vec|Random walks that can stay close to home or roam far, to describe each node.
transe|3|words|TransE|Stores facts as arrows: start at one thing, add the relation, land on the other.
1410.5401|1||Neural Turing Machine|A network with a notepad it learns to read from and write to.
2212.12794|8|graph|GraphCast|Forecasts the world's weather ten days ahead, in under a minute.
1606.07792|9||Wide & Deep|Recommends apps by combining memorised rules with a network that generalises.
1708.05031|9||Neural collaborative filtering|Learns what people will like with a network, from what they clicked.
1503.08895|1|transformer|Memory networks|Answers questions by looking back over stored sentences, several times.
2404.19756|8|network|KAN|Puts a learnable curve on every connection, instead of a single number.
2207.01848|9|transformer|TabPFN|Predicts on a small table in under a second, with no training on that table.
1704.04110|9|recurrent|DeepAR|Learns from many related series at once, and gives a range, not a single guess.
1905.10437|9||N-BEATS|Forecasts a series with plain stacked layers, and can show trend and season apart.
2403.07815|9|transformer|Chronos|Treats numbers over time as words, so a language model can forecast.
rfdiffusion|8|diffusion|RFdiffusion|Designs new proteins by cleaning up noise into a shape.
2103.03206|0|transformer|Perceiver|One model for pictures, sound and more, reading its input through a small bottleneck.
time-clocks|11||Lamport clocks|Shows how computers with no shared clock can still agree on the order things happened.
byzantine-generals|11||Byzantine Generals|Shows how a group can agree on a plan even when some members lie.
flp-impossibility|11||FLP impossibility|Proves no method can always guarantee agreement if even one computer might silently stop.
paxos-made-simple|11|leader|Paxos|A recipe that lets several computers agree on one value even when some crash.
raft|11|leader|Raft|A simpler way for a group of servers to keep identical logs by electing a leader.
pbft|11||PBFT|Lets a group of servers keep working correctly even if some are hacked or lying.
cap-theorem|11|leader|CAP theorem|Proves a networked store cannot stay both always-correct and always-answering when the network splits.
vector-clocks|11||Vector clocks|Gives every computer a list of counters so you can tell which events happened before which.
crdt|11||CRDTs|Data types that let copies be edited separately and always merge to the same result.
chubby|11|leader|Chubby|A small, very reliable service that hands out locks so big systems know who is in charge.
zookeeper|11|leader|ZooKeeper|A shared notice board that many programs use to coordinate, elect leaders and track who is alive.
gfs|11|copies|GFS|Stores huge files across thousands of cheap machines and survives when machines break.
bigtable|11||Bigtable|A giant sorted table spread over many machines, used to store web-scale data.
dynamo|11|ring|Dynamo|A store that always accepts writes, even during failures, and sorts out conflicts later.
cassandra|11|ring|Cassandra|A database with no boss machine that spreads data across many servers and data centers.
spanner|11||Spanner|A worldwide database that uses very accurate clocks to keep everyone's data consistent.
consistent-hashing|11|ring|Consistent hashing|A way to spread data over servers so adding or removing one moves very little.
chord|11|ring|Chord|Lets thousands of computers find who holds a piece of data in a few hops, with nobody in charge.
lsm-tree|11||LSM-tree|Makes writing to a database fast by collecting changes in memory and merging them to disk later.
bloom-filter|11||Bloom filter|A tiny memory trick that quickly says whether an item is definitely absent or probably present.
b-tree|11||B-tree|A tree-shaped index that finds any record on disk in just a few steps.
aries|11||ARIES|Explains how a database keeps a diary so it can recover exactly after a crash.
aurora|11|copies|Aurora|A cloud database whose storage is a separate service that repairs itself.
mapreduce|11|split|MapReduce|Lets you process enormous data by writing two small functions that run on thousands of machines.
spark-rdd|11|split|Spark (RDDs)|Keeps big data in memory and remembers how it was made, so lost pieces can be rebuilt.
dataflow-model|11||Dataflow model|A way to process never-ending data that arrives late or out of order and still get right answers.
kafka|11||Kafka|A shared record that many programs add to and read from, each at their own pace.
dremel|11||Dremel|Answers questions over trillions of rows in seconds by storing data column by column.
pregel|11||Pregel|Processes giant networks by letting each point pass messages to its neighbours in rounds.
end-to-end|11||End-to-end argument|Argues that reliability checks belong at the two ends of a conversation, not in the middle.
unix|11||Unix|Describes a small operating system built from files, simple programs and pipes that connect them.
relational-model|11||Relational model|Proposes storing data as simple tables and asking questions without knowing how it is stored.
bitcoin|11||Bitcoin|Digital money with no bank, where computers race to solve puzzles to agree on who paid whom.
kademlia|11||Kademlia|A way for computers to find each other and shared files without any central directory.
congestion-control|11||Congestion control|Teaches computers to slow down when the network is crowded so the Internet does not jam.
memcache|12|cache|Memcache|Shows how a huge website keeps answers in fast memory so its database is not overwhelmed.
tao|12|cache|TAO|Stores who knows whom and who liked what so billions of page views can read it quickly.
maglev|12|balance|Maglev|Spreads incoming traffic over many servers using ordinary computers instead of special hardware.
tail-at-scale|12|balance|The Tail at Scale|Explains why a few slow replies ruin a big service, and how to work around them.
seda|12||SEDA|Builds a server as a chain of stages with queues so it stays steady under overload.
rest|12||REST|Describes the rules that let the web grow huge, and names that style REST.
1806.04075|12||DAGOR|Lets an overloaded service turn away the least important requests early so the rest still succeed.
borg|12|pack|Borg|Describes the system that decides which of Google's machines runs each program.
omega|12|pack|Omega|Lets several schedulers place work on the same machines at once and sorts out clashes afterwards.
borg-omega-kubernetes|12|pack|Borg to Kubernetes|Shares what Google learned from ten years of running programs in containers.
mesos|12|pack|Mesos|Lets different kinds of large jobs share one pool of machines instead of each owning its own.
firecracker|12||Firecracker|Starts tiny, safe virtual machines in a fraction of a second so many customers can share one computer.
xen|12||Xen|Lets one physical computer safely run several operating systems at the same time.
above-the-clouds|12||Above the Clouds|Explains what cloud computing is and when renting computers beats buying them.
dapper|12||Dapper|Follows one request as it hops between many services to show where the time went.
gorilla|12||Gorilla (monitoring)|Squeezes monitoring measurements into very little memory so recent data can be searched instantly.
1702.05843|12|copies|Chaos Engineering|Argues you should break parts of your live system on purpose to learn if it survives.
internet-scale-services|12||Hamilton's checklist|A checklist of hard-won advice for building a big online service that is cheap to run.
simple-testing|12||Simple Testing|Studies real outages and finds most came from error-handling code nobody tested.
why-internet-services-fail|12||Why services fail|Counts the causes of outages at three big websites and finds human mistakes lead.
hints|12||Lampson's Hints|A veteran builder's short rules of thumb for designing computer systems that work.
canary-analysis-service|12||Canary Analysis|Tests a new release on a few servers first and automatically judges whether it is safe.
f1|12||F1|Shows a database spread over data centres that still behaves like an ordinary one.
architecture-of-a-database-system|12||Inside a database|Walks through the main parts inside a database and how a query travels through them.
snapshot-isolation|12||Isolation levels|Shows the standard safety levels for databases are vaguely defined and miss real problems.
life-beyond-distributed-transactions|12||Beyond transactions|Argues huge applications must give up all-or-nothing updates across machines and use messages instead.
what-goes-around-and-around|12||Database fashions|Reviews twenty years of new database fashions and finds most ended up back at tables and SQL.
quic|12||QUIC|Describes a faster, encrypted replacement for the web's old connection method, tested on real users.
akamai-network|12|cache|Akamai Network|Explains how copies of websites are kept on servers near users all over the world.
flash|12||Flash|Shows how one web server program can juggle thousands of visitors without stalling on slow disk reads.
power-of-two-choices|12|balance|Two choices|Proves that checking just two random servers and picking the less busy one evens out load dramatically.
zanzibar|12||Zanzibar|Answers whether a person is allowed to see something, for every Google product, quickly and consistently.
kraken|12||Kraken|Finds a website's real breaking point by steering extra live visitors onto one part of it.
1902.03383|12||Serverless|Explains serverless computing, where you upload code and the cloud runs and bills it only when used.
autopilot|12|copies|Autopilot|Describes software that installs, watches and repairs thousands of machines with almost no human help.
live-migration|12||Live Migration|Moves a running virtual machine to another computer with almost no pause.
monarch|12||Monarch|Describes Google's worldwide system for collecting and querying health measurements from all its services.
crash-only|12||Crash-Only Software|Argues programs should be built so that crashing and restarting is the normal, safe way to stop.
holistic-config|12||Configerator|Shows how Facebook safely changes thousands of live settings a day without redeploying its code.
metastable-failures|12||Metastable Failures|Explains outages that keep going even after the thing that started them is gone.
why-do-computers-stop|12|copies|Why computers stop|Uses real failure records to show that people and software, not hardware, cause most outages.
2211.10435|13|agent|PAL|Lets the language model write a short program for a maths problem and has a computer run it.
2305.15334|13|agent|Gorilla (tools)|Trains a model to write correct calls to software libraries by looking up their manuals first.
2307.16789|13|agent|ToolLLM|Teaches an open model to chain calls across thousands of real web services, backing up when one fails.
2402.01030|13|agent|CodeAct|Lets an agent act by writing and running small programs instead of filling in one fixed form per step.
2405.15793|13|agent|SWE-agent|Gives a coding agent simple, purpose-built commands for reading and editing files, which makes it fix more bugs.
1603.09320|13|search|HNSW|Finds similar items fast by hopping through a layered web of links, from long jumps to short ones.
1702.08734|13|search|FAISS|Makes similarity search over a billion items fast by using graphics cards well.
2004.12832|13|search|ColBERT|Scores a document by matching each question word to its best-matching word in the document.
2212.10496|13|search|HyDE|Writes a made-up answer first, then searches for real documents that look like it.
2310.08560|13|agent|MemGPT|Gives a chatbot a small desk and a big filing cabinet, and lets it move notes between them.
2404.16130|13||GraphRAG|Turns a pile of documents into a map of linked topics with summaries, so broad questions can be answered.
2303.11366|13|agent|Reflexion|After failing, the agent writes itself a note about what went wrong and tries again with it.
2303.17760|13|agent|CAMEL|Two chatbots are given roles, one giving instructions and one carrying them out, to finish a task together.
2304.03442|13|agent|Generative Agents|Simulated townspeople remember what happens to them, think it over, and plan their days.
2308.00352|13|agent|MetaGPT|Runs a team of AI roles like a software company, passing written documents down an assembly line.
2308.08155|13|agent|AutoGen|A toolkit for building apps where several AI agents, tools and people talk to each other.
2310.03714|13||DSPy|Lets you describe a chain of model calls as code and automatically finds good prompts and examples for it.
1712.05889|13|split|Ray|A system that spreads millions of small computing jobs across many machines and recovers when one fails.
2302.12173|13||Prompt injection|Shows that hidden instructions planted in web pages or emails can hijack an AI assistant that reads them.
2305.05176|13||FrugalGPT|Asks cheap models first and only passes the question to an expensive one when the answer looks unsure.
2307.09702|13||Outlines|Forces a model's output to follow a given pattern by blocking any next word that would break it.
2309.06180|13||vLLM|Stores each request's working memory in small pages, so far more requests fit on one graphics card.
2307.13854|13||WebArena|Realistic copies of websites where agents are tested on everyday tasks like shopping.
2310.06770|13||SWE-bench|Tests whether an AI can fix real reported bugs in real software, checked by the project's own tests.
2311.12983|13||GAIA|Asks questions that are easy for people but need several steps and tools, which AI assistants mostly fail.
2404.07972|13||OSWorld|Tests agents on real desktop computer tasks across apps, checking the final state of the machine.
2406.12045|13||τ-bench|Tests an agent that must chat with a customer, follow company rules and use tools, many times over.
2503.14499|13||Time horizons|Measures AI progress by how long a task, in human working time, an AI can finish half the time.
2205.00445|13|agent|MRKL|Sends each question to the right helper, such as a calculator or a database, instead of guessing.
2307.03172|13||Lost in the Middle|Shows that models miss facts placed in the middle of a long input more often than at the ends.
2310.11511|13|search|Self-RAG|Trains a model to decide when to look things up and to check its answers against what it found.
2309.02427|13|agent|CoALA|A blueprint that sorts any AI agent into kinds of memory, kinds of action and a decision loop.
2312.04511|13|agent|LLMCompiler|Plans all the tool calls up front and runs the ones that do not depend on each other together.
orca|13||Orca|Serves many text requests at once by letting new ones join the batch after every single word.
2210.17323|13||GPTQ|Shrinks a large model to 3 or 4 bits per number in hours while keeping almost all its accuracy.
2311.04934|13||Prompt Cache|Saves the work done on repeated chunks of a prompt so they need not be processed again.
2503.18813|13||CaMeL|Fixes an agent's plan from the trusted request, so text it reads later cannot change what it does.
2308.03688|13||AgentBench|Tests language models as agents across eight different settings, from databases to games.
2503.13657|13||MAST|Sorts more than 1,600 records of multi-agent runs into 14 ways such systems fail.
2601.11868|13||Terminal-Bench|Tests agents on 89 hard, realistic jobs done entirely by typing commands in a terminal.
1510.00149|16|shrink|Deep Compression|Shrinks a trained network 35 to 49 times by cutting, sharing and re-coding its numbers.
1511.00363|16|shrink|BinaryConnect|Trains a network whose connections can only be plus one or minus one.
1603.05279|16|shrink|XNOR-Net|Makes both a network's weights and its inputs one bit each, so arithmetic becomes fast bit operations.
1710.03740|16|shrink|Mixed precision|Trains with half-size numbers while keeping a full-size copy so tiny updates are not lost.
1712.05877|16|shrink|Integer quantization|Lets a network run using only whole numbers, and trains it to cope with the rounding.
2106.08295|16|shrink|Quantization guide|A practical guide to rounding a network's numbers, with or without retraining.
2208.07339|16|shrink|LLM.int8|Halves a language model's memory by using 8-bit numbers and handling rare huge values separately.
2211.10438|16|shrink|SmoothQuant|Moves the spikiness of a layer's inputs into its weights so both round cleanly to 8 bits.
2306.00978|16|shrink|AWQ|Protects the few weights that matter most, judged by their inputs, before rounding the rest.
2402.17764|16|shrink|BitNet b1.58|Trains a language model whose every weight is minus one, zero or plus one.
optimal-brain-damage|16|shrink|Optimal Brain Damage|Removes the connections a trained network would miss least, judged by the curve of its error.
1506.02626|16|shrink|Magnitude pruning|Train, cut the weakest connections, retrain: the network keeps its accuracy with far fewer connections.
1602.07360|16|convolutional|SqueezeNet|Designs a small image network that matches AlexNet's accuracy with 50 times fewer weights.
1709.01686|16|convolutional|BranchyNet|Lets easy inputs leave the network through side exits early, saving time.
1908.09791|16|convolutional|Once-for-All|Trains one flexible network once, then carves out smaller ones for each device without retraining.
2007.10319|16|convolutional|MCUNet|Fits image recognition onto a tiny microcontroller by designing the model and its runtime together.
2301.00774|16|shrink|SparseGPT|Removes half of a huge language model's weights in one pass, with no retraining.
2306.11695|16|shrink|Wanda|Chooses which weights to cut by multiplying each weight's size by the size of its input.
1811.03115|16|transformer|Blockwise decoding|Guesses several next words at once, then keeps the longest run the model agrees with.
1911.02150|16|transformer|Multi-query attention|Lets all attention heads share one set of keys and values, shrinking the memory used while generating.
2211.05102|16|transformer|Scaling transformer inference|Works out how to split a giant language model across many chips for low delay or low cost.
2305.13245|16|transformer|Grouped-query attention|A middle path where attention heads share keys and values in small groups.
2307.08691|16|transformer|FlashAttention-2|Reorganises the attention calculation so the graphics chip wastes less time: about twice as fast as the first FlashAttention.
2306.14048|16|transformer|H2O|Throws away remembered words that are rarely looked at, so long texts need less memory.
2309.17453|16|transformer|StreamingLLM|Keeps the first few words plus the most recent ones, so a model can chat endlessly.
2310.05736|16||LLMLingua|Uses a small model to delete predictable words from a long prompt before sending it.
2401.10774|16|transformer|Medusa|Adds extra output heads that guess several future words at once, then checks them together.
2402.02750|16|shrink|KIVI|Stores a model's working memory in 2 bits per number.
1612.03079|16|batch|Clipper|A layer between apps and models that batches requests, caches answers and picks among models.
1712.06139|16|batch|TensorFlow Serving|Google's system for loading, updating and running trained models for live traffic.
nexus|16|batch|Nexus|Packs many vision models onto shared graphics chips, batching each just enough to meet its deadline.
1905.13348|16||INFaaS|You state the accuracy and speed you need, and the system picks the model version and hardware.
2006.02464|16||Clockwork|Serves thousands of models with a predictable delay, because running a network takes the same time every time.
2207.00032|16||DeepSpeed Inference|Runs very large transformer models by spreading them across graphics chips, main memory and disk.
2209.01188|16||Petals|Runs a huge language model on many people's ordinary graphics cards, joined over the internet.
2302.11665|16||AlpaServe|Splits models across several graphics chips so a burst of traffic for one can borrow the others.
2311.03285|16||S-LoRA|Serves thousands of personalised model add-ons from one shared base model on one machine.
2401.09670|16||DistServe|Uses separate machines for reading the prompt and for writing the answer, so neither slows the other.
2403.02310|16|batch|Sarathi-Serve|Feeds long prompts in small chunks so answers already being written do not stall.
2312.07104|16|cache|SGLang|Speeds up multi-step language-model programs by reusing work on prompts that start the same way.
2407.00079|16|cache|Mooncake|Keeps the model's memory of earlier conversation on cheap storage and reuses it instead of recomputing.
2408.12757|16||NanoFlow|Overlaps the compute-heavy, memory-heavy and network-heavy steps of serving on one chip at once.
1906.02243|16||Energy and policy|Estimates the money and carbon cost of training large language models.
1907.10597|16||Green AI|Argues that research should report efficiency and cost, not only accuracy.
2111.00364|16||Sustainable AI|Traces AI's carbon footprint across data, training, serving and the making of the hardware.
2311.16863|16||Power hungry processing|Measures how much energy different AI tasks use each time they answer.
2508.15734|16||Energy per prompt|Google's measurement of the energy, carbon and water used by one Gemini text prompt.
2405.05465|16||Vidur|A simulator that predicts how a language-model service will perform before paying for real hardware.
theano|15|network|Theano|Lets you write maths in Python and turns it into fast code for a processor or graphics card.
1408.5093|15|network|Caffe|A toolkit that describes a neural network as a stack of layers in a plain settings file.
parameter-server|15||Parameter server|Many worker machines train one model by pushing updates to, and pulling values from, shared server machines.
1502.05767|15|network|Automatic differentiation|Explains how computers work out exact slopes of any program, step by step, without approximating.
1512.01274|15|network|MXNet|A library mixing two styles: describe the whole calculation first, or run it line by line.
1605.08695|15|network|TensorFlow|Describes a model as a graph of steps, then spreads those steps across many machines and chips.
1701.03980|15|network|DyNet|Builds the network's step graph afresh for every example, so each sentence can have its own shape.
1802.05799|15||Horovod|Makes training on many graphics cards need only a few changed lines of code.
jax|15|network|JAX|Watches a Python maths function run once, then compiles that recording into fast code for accelerators.
1912.01703|15|network|PyTorch|A library where a neural network is just ordinary Python code that runs line by line.
llvm|15||LLVM|A shared middle language for compilers, so many programming languages and many chips can reuse one optimiser.
halide|15|order|Halide|Separates what an image filter computes from the order it is computed in, so speed can be tuned separately.
taco|15||TACO|Writes fast loops automatically for maths on tables that are mostly zeros.
1802.04799|15|order|TVM|Takes a trained model and automatically produces fast code for many different kinds of chips.
1802.04730|15||Tensor Comprehensions|Lets researchers write a new layer as a short maths formula and get graphics-card code automatically.
1805.00907|15||Glow|Rewrites a network in two simpler steps, so a new chip only has to support a few basic operations.
1805.08166|15|order|AutoTVM|Teaches a model to guess which version of a loop will run fastest, saving slow trial runs.
1904.08368|15||Relay|Treats a neural network as a small typed program, so one compiler can optimise models with loops and branches.
triton|15|order|Triton|A small language for writing graphics-card routines in blocks of data, without hand-tuning every detail.
taso|15||TASO|Automatically discovers and proves rewrite rules that make a network's step graph run faster.
2002.11054|15||MLIR|A kit for building compilers whose many levels of detail all live in one shared structure.
2006.06762|15|order|Ansor|Searches a far larger space of loop arrangements to find faster code without hand-written templates.
2112.08429|15||torch.fx|Records a PyTorch model as an editable list of steps, so tools can inspect and rewrite it.
pytorch-2|15||PyTorch 2|Speeds up ordinary PyTorch code by quietly capturing chunks of it and compiling them as it runs.
diannao|14||DianNao|A small special-purpose chip design for neural networks that takes memory traffic as seriously as arithmetic.
catapult|14||Catapult|Put reprogrammable chips into servers to speed up a web search engine.
1502.02551|14|shrink|Limited precision|Shows networks can train with 16-bit numbers if rounding is random instead of always to nearest.
eyeriss|14||Eyeriss|A low-power chip for image networks that saves energy mainly by moving data as little as possible.
1602.01528|14|shrink|EIE|A chip that runs a pruned, shrunken network directly, skipping all the zeros.
1703.09039|14||Efficient processing survey|A guided tour of how to run neural networks fast and with little energy, in hardware and software.
1704.04760|14||TPU|Google's own chip for running neural networks in its data centres, built around one giant multiply unit.
1708.04485|14||SCNN|A chip for image networks that keeps weights and data compressed and multiplies only non-zero pairs.
brainwave|14||Brainwave|A neural-network processor built on reprogrammable chips, tuned to answer one request at a time very quickly.
1910.01500|14||MLPerf training|A shared, fair test of how fast different systems can train models to a target quality.
1911.02549|14||MLPerf inference|A shared, fair test of how fast systems answer with a trained model, from phones to data centres.
groq-tsp|14||Groq TSP|A chip with no caches or guessing, so the compiler knows exactly when every result will arrive.
2009.06489|14||Hardware lottery|Argues that research ideas often win because they fit the available machines, not because they are best.
2403.14123|14||AI and the memory wall|Shows that moving data in and out of memory, not arithmetic, now limits how fast language models run.
2505.09343|14||DeepSeek-V3 hardware|A lab explains where today's chips and networks held back training and running its large language model.
blas|14||BLAS|Agrees on a small set of standard building blocks for arithmetic on lists of numbers.
level3-blas|14|order|Level 3 BLAS|Adds standard building blocks for multiplying whole grids of numbers, which computers can run much faster.
lapack|14||LAPACK|A shared toolbox for solving equations with grids of numbers that runs fast on many different computers.
atlas|14|order|ATLAS|A program that tests many versions of its own code on your computer and keeps the fastest.
gotoblas|14|order|GotoBLAS|Shows step by step how to multiply big grids of numbers as fast as a chip allows.
blis|14|order|BLIS|Builds a whole fast maths library around one tiny hand-tuned piece of code per chip.
strassen|14||Strassen's algorithm|Multiplies two grids of numbers with fewer multiplications than the school method needs.
cache-blocking|14|order|Cache blocking|Shows that working on small tiles of a big grid keeps data close and speeds things up.
cache-oblivious|14|order|Cache-oblivious algorithms|Designs methods that use a computer's fast memory well without knowing how big it is.
fftw3|14||FFTW|Breaks a signal into its frequencies quickly by trying different plans and keeping the fastest.
goldberg-floating-point|14||Floating point guide|Explains why computers get decimals slightly wrong and how to keep the errors small.
kahan-summation|14||Kahan summation|A small trick that keeps tiny errors from piling up when adding many numbers.
brook|14||Brook|An early language that let graphics chips do general number crunching, not only pictures.
cuda|14|split|CUDA|Lets ordinary programmers write code that runs on a graphics chip's many small workers at once.
gpu-computing|14||GPU computing survey|Explains how chips built for video games became engines for science and general computing.
opencl|14||OpenCL|One shared way to write programs that run on graphics chips and processors from any maker.
gpu-scan-primitives|14||GPU running totals|Shows how a graphics chip can compute running totals in parallel, a building block for sorting and more.
gpu-spmv|14||Sparse formats on GPU|Compares ways to store mostly empty grids of numbers so a graphics chip can multiply them quickly.
magma|14||Hybrid GPU linear algebra|Splits equation solving between a normal processor and a graphics chip so each does what it does best.
chellapilla-convnets|14||Convolution as matrix multiply|Speeds up image-recognition networks by turning their sliding filters into one big grid multiplication.
raina-gpu-learning|14||Deep learning on GPUs|Shows that graphics chips can train large neural networks many times faster than ordinary processors.
1003.0358|14|network|Big simple nets on GPU|Shows that a plain, big neural network trained on a graphics chip reads handwritten digits very accurately.
1410.0759|14||cuDNN|A library of fast, ready-made neural network operations for graphics chips.
amdahls-law|14|split|Amdahl's law|Shows that the part of a job that cannot be shared limits how much extra workers help.
gustafsons-law|14|split|Gustafson's law|Argues that more workers stay useful because we give them bigger jobs, not the same job.
flynn-taxonomy|14||Flynn's taxonomy|Sorts computers into four kinds by how many instructions and data items they handle at once.
mpi|14||MPI|A standard way for programs on separate computers to work together by sending messages.
work-stealing|14|split|Work stealing|Idle workers take waiting tasks from busy ones, and the paper proves this wastes little time.
openmp|14|split|OpenMP|Lets a programmer mark a loop so several processor cores share its work.
slp-vectorization|14||SLP vectorization|Teaches a compiler to bundle similar small calculations so the chip does several at once.
view-from-berkeley|14||View from Berkeley|A map of where computing must go once chips stop getting faster and only get more cores.
amdahl-multicore|14|split|Amdahl in the multicore era|Works out whether a chip should have many small cores, a few big ones, or a mix.
roofline|14||Roofline|One simple chart that shows whether a program is held back by arithmetic speed or memory speed.
dark-silicon|14||Dark silicon|Predicts that chips will have to leave a growing share of themselves switched off to stay within their power limit.
new-golden-age|14||New golden age|Explains why chips stopped getting faster for free and why specialised chips are the future.
optimal-brain-surgeon|16|shrink|Optimal Brain Surgeon|Works out which connections a trained network can lose with the least harm, and removes them.
model-compression|16|network|Model compression|Trains one small, fast model to copy the answers of a large group of models.
1911.11134|16|shrink|RigL|Trains a network with most connections missing from the start, swapping which ones exist as it learns.
2101.00190|16||Prefix-Tuning|Teaches a finished language model a new task by learning a few extra numbers placed before the input.
2303.06865|16||FlexGen|Runs a large language model on one graphics card by spilling data onto ordinary memory and disk.
2310.07240|16|cache|CacheGen|Shrinks a model's saved working memory so it can be sent over a network and reused quickly.
2312.11514|16||LLM in a flash|Runs a language model too big for a device's memory by loading only needed parts from storage.
2401.15077|16||EAGLE|A small helper drafts several words ahead from the model's inner signals, and the full model checks them.
2402.14905|16|transformer|MobileLLM|Designs very small language models, under a billion weights, that can run on a phone.
2404.16710|16||LayerSkip|Trains a model so it can answer from its early layers, then checks the answer with the rest.
2411.15100|16||XGrammar|Forces a language model's output to follow a set format, such as JSON, with little added delay.
cooley-tukey-fft|14||FFT|A quick way to split a signal into its frequencies, using far fewer steps than before.
memory-wall|14||Memory wall|Warns that processors speed up much faster than memory, so memory will end up limiting speed.
0909.4061|14||Randomized SVD|Uses random sampling to find a simpler, close-enough version of a very large table of numbers.
computing-energy-problem|14||Computing's energy problem|Explains that power now limits computer speed, and argues for hardware built for specific jobs.
1509.09308|14||Winograd convolution|Works out small picture windows with fewer multiplications, so seeing networks run faster.
2209.05433|14|shrink|FP8|Proposes a standard way to store numbers in eight bits for training and running networks.
2304.01433|14||TPU v4|Describes Google's fourth-generation AI supercomputer, whose links between chips can be rewired using light.
1106.5730|15|split|Hogwild!|Lets many processors update a model at once without waiting for each other, and shows it still works.
distbelief|15|split|DistBelief|Trains very large networks by spreading the work across thousands of machines.
1201.0490|15||scikit-learn|A Python library that offers many standard machine learning methods behind one simple, consistent interface.
2006.10256|15||NumPy|Describes the Python library for fast maths on grids of numbers that many scientific tools rely on.
1910.03771|15||Hugging Face Transformers|A shared library that gives many language models one common interface, with ready-trained versions to download.
1909.08053|15|split|Megatron-LM|Splits each layer of a large language model across several graphics cards so it can be trained.
1910.02054|15||ZeRO|Stops every graphics card from holding a full copy of the model's training state, so larger models fit.
2101.12127|15||tf.data|A toolkit for building pipelines that read and prepare training data quickly.
1907.10902|15||Optuna|A tool that tries many training settings automatically and stops poor attempts early.
distributed-snapshots|11||Chandy-Lamport snapshots|Records what every machine was doing at one moment, without stopping any of them.
epidemic-algorithms|11||Gossip protocols|Machines pass updates to random neighbours, like a rumour, until every copy matches.
vr-revisited|11|leader|Viewstamped Replication|One machine leads the copies, and the others pick a new leader when it fails.
linearizability|11||Linearizability|Says when shared data used by many at once still acts as if requests ran one by one.
state-machine-approach|11|leader|State machine replication|Keep copies of a service in step by giving each copy the same requests in the same order.
chain-replication|11|copies|Chain Replication|Copies stand in a line: writes enter at the head and reads are answered at the tail.
drf|11|pack|DRF|Shares a cluster fairly when jobs need different mixes of processor and memory.
cockroachdb|11|leader|CockroachDB|A database spread across regions that keeps working and stays correct when machines or regions fail.
dynamodb-2022|11||DynamoDB|How Amazon runs one database service for very many customers while keeping response times steady.
protection-of-information|12||Saltzer and Schroeder|Sets out design rules, such as least privilege, for protecting information in shared computers.
access-path-selection|12||Selinger optimizer|The database estimates the cost of each way to answer a question and picks the cheapest.
darpa-design-philosophy|12||Internet design philosophy|Explains the goals behind the Internet's design and why those goals shaped it as they did.
dns-development|12||DNS|Looks back at how the Internet's naming system was built and what its designers learned.
c-store|12||C-Store|Stores a table column by column instead of row by row, so large reports run faster.
haystack|12||Haystack|Packs many photos into a few large files, so fetching one usually needs a single disk read.
bbr|12||BBR|Sets sending speed from the link's measured capacity and delay, instead of waiting for lost data.
lets-encrypt|12||Let's Encrypt|A free, automated service that gives websites the certificates they need for encrypted connections.
serverless-in-the-wild|12||Serverless in the Wild|Studies how small on-demand cloud programs are really used, and how to cut their start-up waits.
bm25|13||BM25|Explains the maths behind a classic way to rank documents by how well they match a search.
2204.01691|4||SayCan|A robot picks its next step by combining what a language model suggests with what it can do.
2303.17580|13|agent|HuggingGPT|A language model plans a task, then hands each part to a specialist model and sums up.
2305.14325|13|agent|Multiagent Debate|Several copies of a model argue over their answers for a few rounds, then settle on one.
2306.06070|13||Mind2Web|A collection of tasks on real websites for testing agents that follow written instructions.
2309.15817|13||ToolEmu|Tests an agent's risky behaviour by having a language model pretend to be its tools.
2407.16741|13|agent|OpenHands|An open platform where agents write code, run commands and browse the web in a sealed-off space.
2504.19413|13|agent|Mem0|A memory layer that pulls key facts from conversations and stores them for later sessions.
2506.13131|13|agent|AlphaEvolve|A coding agent that improves programs through repeated rounds of model-written changes and automatic checks.
2505.22954|13|agent|Darwin Gödel Machine|A coding agent rewrites its own code, tests each new version and keeps the ones that work.
lstm|6|recurrent|LSTM|A memory cell with gates lets a network remember things across long stretches.
bleu|1||BLEU|Scores a machine translation by how many word groups it shares with human translations.
1606.05250|1||SQuAD|Over 100,000 questions about Wikipedia articles, each answered by a piece of the article's text.
1904.09751|1||Nucleus sampling|Picks the next word from the smallest set of likely words, and ignores the unreliable rest.
2009.03300|1||MMLU|A test covering 57 subjects, from maths to law, checks what a language model knows.
2101.03961|1|experts|Switch Transformer|Each word goes to one of many expert parts, so a huge model stays cheap to run.
2104.08821|1|transformer|SimCSE|Reads one sentence twice with small random changes; the two results should match more than other sentences.
2109.01652|1|transformer|FLAN|Training on many tasks written as instructions helps a model do new tasks it never saw.
2110.14168|1||GSM8K|8,500 school maths word problems, plus a second model that judges which answers are right.
2111.00396|1||S4|A different kind of sequence model that handles inputs ten thousand steps long or more.
2201.12086|0||BLIP|One model both understands and writes picture captions, and cleans up its own messy training data.
2205.11916|1||Zero-shot CoT|Adding "Let's think step by step" to a question makes a model reason better.
2212.04089|1||Task arithmetic|Subtract a model's weights before training from those after, and you get a skill you can add or remove.
2212.10560|1||Self-Instruct|A model writes its own instructions and examples, which are filtered and used to train it.
2301.12597|0||BLIP-2|A small bridge joins a finished image model to a finished language model, so it can talk about pictures.
2303.08774|1|transformer|GPT-4|Report on a large model that takes text and images and writes text, with test results.
2306.05685|1||LLM-as-a-judge|Tests whether a strong language model can grade chatbot answers the way people would.
2403.05530|1||Gemini 1.5|A model that reads hours of video and audio, or huge piles of text, in one go.
2404.14219|1|transformer|Phi-3|A language model with 3.8 billion numbers inside, small enough to run on a phone.
2405.09818|1||Chameleon|Pictures are turned into word-like pieces, so one model reads and writes text and pictures in any order.
2408.03314|1||Test-time compute|On some problems, spending more computing while answering beats using a much bigger model.
2410.00037|7||Moshi|A speech model that listens and speaks at the same time, with no fixed turns.
2501.14249|1||Humanity's Last Exam|2,500 expert-written questions across dozens of subjects that leading language models mostly get wrong.
2501.19393|1||s1|Training on only 1,000 worked examples gives a model that thinks longer when told to wait.
2503.19786|1|transformer|Gemma 3|An open family of small models that read images as well as text, in many languages.
2505.09388|1|transformer|Qwen3|An open model family with a switch between slow step-by-step thinking and quick answers.
2506.06941|1||Illusion of Thinking|Puzzles of rising difficulty show that reasoning models' accuracy collapses past a certain point.
2509.04664|1||Why LMs hallucinate|Models make things up because training and tests reward guessing over admitting they are unsure.
gnn-model|3|graph|Original GNN|Each point in a network updates itself from its neighbours until the whole picture settles.
1511.05493|3|graph|Gated graph networks|Gives graph networks a memory unit borrowed from sequence models, so they can output sequences too.
1606.09375|3|graph|ChebNet|Brings picture-style windows to graphs, made fast by only looking a few steps away.
1703.06103|3|graph|R-GCN|A graph network for data where links come in many kinds, like facts in a knowledge base.
1806.01261|3|graph|Graph Networks|Argues that building in the links between things helps machines learn, and puts graph networks in one frame.
alphago|4|trying|AlphaGo|A program that learned from human games and self-play beat a professional Go player.
1511.05952|4|trying|Prioritized replay|Replays surprising past experiences more often, so a game-playing agent learns faster.
1802.09477|4|trying|TD3|Stops an agent overrating its own actions by keeping two judges and trusting the lower score.
1803.10122|4||World Models|An agent learns a small model of its world and can practise inside its own dreams.
glorot-init|5|network|Xavier initialisation|Shows why deep networks stalled, and how to pick starting weights so signals keep flowing.
adagrad|5|network|AdaGrad|Gives every weight its own step size, with smaller steps for weights that change often.
1608.03983|5|network|SGDR|Lowers the step size along a smooth curve, then starts it high again, over and over.
1611.03530|5|network|Rethinking generalization|Networks can memorise random labels perfectly, so old explanations of why they work on new data fall short.
1710.09412|5|network|mixup|Trains on blends of two examples and their labels, which helps on new data.
turing-test|6||Turing test|Asks whether machines can think, and proposes a conversation game as the test.
valiant-pac|6||PAC learning|Defines what it means for a machine to learn something from examples in reasonable time.
boltzmann-machine|6||Boltzmann machine|A network of on-off units that learns hidden patterns using only information available at each connection.
backprop|6|network|Backpropagation|Shows how a network can learn by passing its errors backwards to adjust hidden layers.
svm|6||Support vector machine|Separates two groups with the widest possible gap, even when the data overlaps.
1610.02415|8|autoencoder|Chemical VAE|Turns molecules into points on a smooth map, so searching for better ones becomes easier.
1711.10561|8||PINNs|Trains a network to obey known physics equations, so it can learn from little data.
2010.08895|8||Fourier Neural Operator|Learns to solve whole families of physics equations at once, much faster than classic solvers.
alphatensor|8||AlphaTensor|A game-playing program searched for, and found, faster ways to multiply matrices.
2211.02556|8||Pangu-Weather|A network trained on decades of past weather forecasts the globe quickly and accurately.
gnome|8||GNoME|Graph networks trained at scale predicted 2.2 million new crystal structures expected to be stable.
gradient-boosting|9||Gradient boosting|Builds a strong predictor by adding small trees, each one fixing the last one's mistakes.
random-forests|9||Random forests|Many decision trees, each grown with some randomness, vote together for a steadier answer.
matrix-factorization|9||Matrix factorization|Recommends items by describing each user and item with a few hidden taste numbers.
lightgbm|9||LightGBM|Speeds up boosted trees by keeping the most useful rows and bundling columns that rarely overlap.
1912.09363|9||Temporal Fusion Transformer|Forecasts many steps ahead and shows which inputs and past moments mattered.
2207.08815|9||Trees vs deep learning|Tests why tree models still beat neural networks on ordinary medium-sized tables.
1311.2901|10|convolutional|ZFNet|Shows what each layer of a photo network responds to, by tracing it back to the picture.
1602.04938|10||LIME|Explains one prediction by fitting a simple model around that single example.
1610.01644|10||Linear probes|Trains a small sorter on each layer to see what that layer knows.
1703.01365|10||Integrated Gradients|Credits each input for an answer by adding up its effect along a path from a blank input.
1705.07874|10||SHAP|Splits a prediction fairly among its inputs, using an idea from game theory.
2211.00593|10||IOI circuit|Maps the parts of a small GPT-2 that work out who is given something in a sentence.
1311.2524|0|convolutional|R-CNN|Picks out likely spots in a photo, then runs a network on each one to name what is there.
1705.07750|0|convolutional|I3D|Stretches a photo network through time, so it can recognise actions in video.
2104.14294|0|transformer|DINO|A network teaches itself from unlabeled photos and ends up outlining objects without being told to.
2304.07193|0|transformer|DINOv2|Learns from a huge set of photos without labels, and the result is useful for many seeing tasks.
2303.15343|0||SigLIP|Matches photos with captions by judging each pair on its own, not against all the others.
2303.05499|0||Grounding DINO|Finds and boxes any object you name in words, even kinds it was never trained to find.
2401.10891|0||Depth Anything|Works out how far away everything in one photo is, after learning from 62 million photos without labels.
2312.14132|0||DUSt3R|Builds a 3D model from a few photos without knowing where the cameras were.
2503.11651|0||VGGT|One network turns photos of a scene into camera positions and a 3D shape in under a second.
2308.04079|0||3D Gaussian Splatting|Builds a scene from many soft coloured blobs, which can be drawn from new angles in real time.
2201.05989|0||Instant NGP|A lookup table lets a tiny network learn a 3D scene in seconds.
2105.05233|2|diffusion|Classifier guidance|A better design and hints from a photo-naming network let diffusion beat the two-network picture makers.
2207.12598|2|diffusion|Classifier-free guidance|Steers a picture toward its description by mixing the model's guesses made with and without it.
2209.03003|2||Rectified Flow|Turns noise into data along paths kept as straight as possible, so few steps are needed.
2202.00512|2|diffusion|Progressive Distillation|A student model learns to do in one step what its teacher does in two, again and again.
2204.03458|2|diffusion|Video Diffusion Models|Stretches picture diffusion to video: the model cleans the noise from all frames together.
2311.15127|2|diffusion|Stable Video Diffusion|Makes short videos from text or one picture, and shows that choosing the training videos carefully matters.
2209.14988|2||DreamFusion|Makes a 3D object from a description, using a picture-making model as the judge.
2208.12242|2|diffusion|DreamBooth|Teaches a picture maker one particular subject from a few photos, then draws it in new scenes.
2307.01952|2|diffusion|SDXL|A larger Stable Diffusion with a second text reader and a finishing step for finer detail.
2406.11838|2||MAR|Draws a picture piece by piece, without first rounding each piece to one of a fixed set.
1508.01211|7|recurrent|LAS|One network listens to speech and spells out the words letter by letter.
1712.05884|7||Tacotron 2|Turns text into a picture of the sound, then a second network turns that picture into speech.
2005.08100|7||Conformer|Recognises speech by mixing a close look at nearby sounds with a view of the whole sentence.
2010.05646|7||HiFi-GAN|Turns a picture of sound into audio quickly, trained against judges that check its repeating patterns.
2106.07447|7||HuBERT|Learns speech from audio without labels by hiding parts and guessing which kind of sound belongs there.
2107.03312|7|autoencoder|SoundStream|Squeezes speech and music into a few numbers per moment, then rebuilds the sound.
2210.13438|7|autoencoder|EnCodec|Squeezes audio into short codes as it plays, and rebuilds it at high quality.
2209.03143|7||AudioLM|Turns audio into a string of symbols and guesses the next one, as a language model does.
2301.02111|7||VALL-E|Reads text aloud in a new person's voice after hearing three seconds of them speaking.
2306.05284|7||MusicGen|One language model writes music as audio codes, guided by a description or a tune.
2111.03945|7||IndicWav2Vec|Learns to hear 40 Indian languages from speech nobody wrote down, then needs little written-down speech.
2212.05409|1|transformer|IndicBERT v2|One gap-filling model for 24 Indian languages, trained on Indian text only.
2305.16307|1|transformer|IndicTrans2|Translates between English and all 22 languages listed in India's Constitution.
2211.09536|7||AI4Bharat TTS|Tries the main ways to build a voice, in Hindi and Tamil, then builds voices for 13 Indian languages.
1412.6550|16||FitNets|A small student network learns better by copying a big teacher's middle layers, not only its final answers.
1608.08710|16||Filter pruning|Removes whole filters from an image network, which saves real computing time.
1707.01083|16||ShuffleNet|Two cheap tricks make an image network light enough to run on a phone.
1711.02281|16||Non-autoregressive translation|A translator that writes all its words at once instead of one by one, which cuts the wait.
1909.10351|16||TinyBERT|A much smaller BERT that learns by copying a big one, layer by layer.
2104.08691|16||Prompt tuning|Teaches a frozen language model a new task by learning only a short prompt made of numbers.
2210.09461|16||Token Merging|Merges look-alike pieces of a picture inside a vision transformer, so it runs faster with no retraining.
2402.09353|16||DoRA|Splits each weight into a size and a direction and tunes them apart, which improves on LoRA.
2501.01005|16||FlashInfer|A library of fast attention routines for graphics chips, made for serving language models.
2506.17298|16||Mercury|A language model that writes many words at once by cleaning up noise, the way image makers do.
conjugate-gradients|14||Conjugate gradients|Solves huge sets of linear equations step by step, without ever inverting the matrix.
moores-law|14||Moore's law|Predicts that the number of parts on a chip will keep growing fast, making electronics steadily cheaper.
dennard-scaling|14||Dennard scaling|The rules for shrinking transistors so that they get faster without using more power for their area.
cots-hpc|14||GPU cluster training|A handful of ordinary graphics-card servers, joined by a fast network, train very large neural networks.
dadiannao|14||DaDianNao|Designs a machine built only for neural networks. An early case for custom AI hardware.
truenorth|14||TrueNorth|A chip with a million brain-style spiking neurons, built to run on very little power.
fpga-accelerator|14||FPGA accelerator|Fits an image network onto a reprogrammable chip by balancing computing against memory traffic.
1610.02365|14||Light-based neural network|Does a neural network's matrix maths with light, on a programmable optical chip.
room-at-the-top|14||Room at the Top|As chips stop shrinking, speed must come from better software, better algorithms and special hardware.
2202.05924|14||Compute trends|Measures how fast the computing used to train AI models has grown, and how deep learning sped that up.
wengert-list|15||Wengert list|A program works out derivatives by itself, by breaking a formula into small steps.
pandas|15||pandas|Introduces the table-like data structures behind pandas, the Python library many people prepare data with.
libsvm|15||LIBSVM|A free library that let anyone train support vector machines without writing the hard maths.
random-search|15||Random search|Trying random settings finds a good model faster than trying every point on a neat grid.
hidden-technical-debt|15||Hidden technical debt|Machine learning systems are quick to build but costly to keep running. The paper lists the hidden traps.
1603.06560|15||Hyperband|Speeds up the search for good settings by giving many candidates a small budget and stopping the weak ones early.
1907.10121|15||SciPy|Describes SciPy, the shared Python toolbox of maths routines that much scientific code is built on.
2010.08678|15||TensorFlow Lite Micro|A framework for running machine learning models on tiny, low-power chips with very little memory.
matplotlib|15||Matplotlib|Introduces Matplotlib, the Python library behind many of the charts in machine learning papers.
rpc|11||Remote procedure calls|Lets a program call a function on another computer almost as if it were its own.
raid|11||RAID|Many cheap disks working together, with spare copies of the data, can beat one big costly disk.
log-structured-fs|11||Log-structured file system|Writes everything to disk as one long running log, which makes writing fast and crash recovery quick.
failure-detectors|11||Failure detectors|Machines can still reach agreement even when their guesses about who has crashed are sometimes wrong.
ceph|11||Ceph|A file system over many machines, where clients work out where data lives instead of asking a central table.
hdfs|11||HDFS|Stores very large files across thousands of ordinary machines, in blocks with several copies of each.
percolator|11||Percolator|Updates a huge data set piece by piece as new data arrives, instead of rebuilding it from scratch.
spark-streaming|11||Spark Streaming|Handles a never-ending stream of data as a series of tiny batch jobs, so failures are quick to recover from.
snowflake|11||Snowflake|A data warehouse built for the cloud, where storage and computing grow or shrink separately.
1803.05069|11||HotStuff|Lets machines agree on one history even when some lie, with messages that grow only in step with their number.
first-tcp|12||First TCP paper|Joins separate computer networks into one, with a shared protocol that carries packets between them.
diffie-hellman|12||Diffie-Hellman|Two people who have never met agree on a secret key over a line that anyone can listen to.
rsa|12||RSA|Publish a key that lets anyone lock a message for you, while only you can unlock it.
database-recovery|12||Database recovery|A common set of words for how a database gets back to a correct state after a crash.
google-search|3||Google search engine|How the first Google was built: crawl the web, index it, and rank pages by the links pointing to them.
fat-tree|12||Fat-tree network|Builds a data centre network for tens of thousands of machines from many cheap, ordinary switches.
openflow|12||OpenFlow|Lets outside software fill in a switch's table, so people can program how a network forwards traffic.
1801.01203|12||Spectre|A speed trick in almost every modern processor, guessing ahead, can be abused to read other programs' secrets.
duckdb|12||DuckDB|A fast analytics database that runs inside your own program, with no separate server.
2112.09332|13||WebGPT|Trains a language model to search and browse the web, and to quote its sources when it answers.
2207.01206|13||WebShop|A pretend shopping site that tests whether an agent can follow a written request and buy the right item.
2307.07924|13||ChatDev|A team of chatting AI agents, each with a job such as designer, coder or tester, builds software together.
2308.11432|13||Agent survey|A map of the field: how language-model agents are built, what they are used for and how they are tested.
2310.04406|13||Language Agent Tree Search|An agent tries several paths, scores them and backs up to try another, like a game-playing tree search.
2408.06292|13||The AI Scientist|A system of language models runs a whole research project, from idea to experiments to a written paper.
2501.12326|13||UI-TARS|One model that only looks at screenshots uses a computer with mouse and keyboard.
2503.23278|13||MCP study|Explains the Model Context Protocol, which connects AI models to outside tools, and lists its security risks.
1511.06709|1||Back-translation|Machine-translates one-language text backwards to make extra training pairs. It helps most when real pairs are scarce.
1611.04558|1||Many-language translator|One translation model handles many languages, with a small tag saying which language to write in.
1901.07291|1||XLM|Trains one language model on many languages at once, so what it learns in one carries over to another.
1911.02116|1||XLM-R|One model trained on plain text in a hundred languages. It gains most on languages with little data.
2001.08210|1||mBART|Learns to repair scrambled text in many languages first, which makes it much better at translation afterwards.
2003.11080|1||XTREME|A test in 40 languages. Models that match people in English fall well short elsewhere.
2004.09095|1||State and fate of languages|Counts the data and research for each language, and finds only a few of the world's languages are served.
2207.04672|1||NLLB|One model that translates between about 200 languages, many of them with very little written data.
1912.06670|7||Common Voice|Volunteers record and check read-aloud speech, building open speech data for dozens of languages.
2111.09296|7||XLS-R|Learns from unlabelled speech in 128 languages, which improves speech recognition for rich and poor languages alike.
2205.12446|7||FLEURS|The same sentences spoken in 102 languages: one fair test for speech recognition and speech translation.
2305.13516|7||MMS|Builds speech recognition and speech synthesis for over 1,100 languages, from recordings of read-aloud texts.
1710.02855|1||IIT Bombay Hindi corpus|1.49 million English-Hindi sentence pairs, a shared base for training and comparing translators.
indicnlpsuite|1||IndicNLPSuite|Text, word numbers, compact language models and a test set for 11 Indian languages, in one place.
2004.12376|1||GLUECoS|Tests models on mixed English-Hindi and English-Spanish text, the way many people really write.
2103.10730|1||MuRIL|A BERT trained on Indian languages, including text typed in Latin letters and mixed with English.
2104.05596|1||Samanantar|Mined the web for 49.7 million sentence pairs between English and 11 Indian languages.
2109.02903|1||IndicBART|A text-writing model for 11 Indian languages that shares learning across their related scripts.
2303.12528|1||MEGA|Tests chat models in 70 languages, and shows where low-resource languages remain hard.
2403.06350|1||IndicLLMSuite|Releases text and instruction pairs in 22 Indian languages, so large language models can be trained for them.
2404.16816|1||IndicGenBench|A test of writing tasks in 29 Indian languages. Every model tested does worse in them than in English.
2104.00235|7||MUCS 2021|A public challenge with transcribed speech in seven Indian languages, including Hindi-English mixed speech.
2208.11761|7||IndicSUPERB|Collects labelled speech in 12 Indian languages from across the country, and tests speech models on six tasks.
2403.01926|7||IndicVoices|Gathers natural, mostly unscripted speech in 22 Indian languages, and builds a speech recogniser for all of them.
2409.05356|7||IndicVoices-R|Cleans up speech-recognition recordings into audio good enough to train text to speech in 22 Indian languages.
1906.08237|1||XLNet|Learns from the words on both sides of a gap without hiding words, by predicting them in shuffled orders.
2204.02311|1||PaLM|A very large language model that keeps getting better at learning from a few examples as it grows.
2307.09288|1||Llama 2|Open chat models in several sizes, with an account of how they were tuned for dialogue and safety.
2310.06825|1||Mistral 7B|A carefully built small model that beats a model nearly twice its size on the tests it was given.
2412.19437|1||DeepSeek-V3|A huge model that switches on only part of itself per word, so it is cheap to train and run.
2507.20534|1||Kimi K2|An open trillion-parameter model, trained with a new optimiser and no sudden jumps in the loss.
1406.1078|1||RNN Encoder-Decoder|One network squeezes a sentence into a list of numbers, and a second unfolds it into a translation.
1609.08144|1||GNMT|Makes neural translation fast and accurate enough to run a real translation service.
ibm-models|1||IBM translation models|Learns translation from pairs of sentences, by estimating which words line up with which.
1310.4546|1||Negative sampling|Word numbers train faster and come out better when common words are sampled less often.
1808.06226|1||SentencePiece|Cuts text into word pieces straight from raw sentences, with no language-specific rules first.
latent-semantic-analysis|1||Latent semantic analysis|Places documents and words in a shared space of meanings, so a search finds different words for one idea.
inverse-document-frequency|1||Inverse document frequency|In a search, a match on a rare word should count for more than a match on a common word.
2002.08909|1||REALM|A language model learns, during its own training, to look documents up instead of storing every fact.
2303.17651|1||Self-Refine|The model criticises its own draft and rewrites it, with no extra training.
1804.07461|1||GLUE|One score across several language tasks, to see whether a model understands language in general.
rouge|1||ROUGE|Scores a summary automatically by how much of its wording overlaps with summaries written by people.
2211.09110|1||HELM|Argues language models should be tested on many uses and many measures at once, not on accuracy alone.
penn-treebank|1||Penn Treebank|A large collection of English text labelled by hand with its grammar, long a standard for language systems.
natural-questions|1||Natural Questions|Real search-engine questions, each paired with a Wikipedia page and an answer marked by a person.
stochastic-approximation|5||Stochastic approximation|Homes in on the right answer with many small steps based on noisy measurements. The idea behind today's training.
1211.5063|5||Gradient clipping|Explains why training signals blow up or fade in recurrent networks, and caps the size of each step.
curriculum-learning|5||Curriculum learning|A network can learn better when it sees easy examples first and harder ones later.
1606.08415|5||GELU|A smooth on-off rule for each unit, which beat ReLU in the paper's own tests.
2502.16982|5||Muon|Shows a newer optimiser called Muon also works for large language models, with a few additions.
viola-jones|0||Viola-Jones|Finds a face in a photo in a fraction of a second, with a chain of very quick light-and-dark checks.
sift|0||SIFT|Picks out small distinctive points in a photo that still match from another view or at another size.
imagenet|0||ImageNet|A very large collection of labelled photos, arranged in a tree of categories, for teaching computers to see.
1405.0312|0||COCO|Everyday photos in which each object is outlined and named, used to train and score object finders.
1406.2199|0||Two-stream networks|Recognises actions in video with two networks: one looks at still frames, the other at motion.
1502.03044|0||Show, Attend and Tell|Writes a caption for a photo while looking at one part at a time, and shows where it looked.
1512.02325|0||SSD|Finds every object in a single pass, by scoring a fixed set of boxes of several shapes and sizes.
1612.03144|0||Feature Pyramid Networks|Finds objects of very different sizes by joining a network's coarse layers to its fine ones.
2006.07733|0||BYOL|Learns to see without labels, by predicting what a slowly updated copy of itself says about another view.
2506.09985|0||V-JEPA 2|Learns from watching internet video, then predicts what comes next and plans a robot's actions.
2511.16719|0||SAM 3|Give it a short phrase or an example, and it finds, outlines and follows every matching object.
1508.06576|2||Neural style transfer|Separates what a photo shows from the style of a painting, then redraws the photo in that style.
1706.08500|2||FID|Gives the two halves of a GAN different learning rates, and introduces the FID score for judging generated pictures.
1710.10196|2||Progressive GAN|Starts with tiny pictures and adds layers for finer detail, step by step, up to large sharp faces.
1807.03039|2||Glow (flow)|An image maker built only from steps that can be run backwards, which still makes realistic large pictures.
2102.09672|2||Improved DDPM|A few simple changes let diffusion models make pictures in far fewer steps.
2112.10741|2||GLIDE|Draws realistic pictures from a written description, and repaints part of a picture on request.
2209.14792|2||Make-A-Video|Builds a text-to-video model on a text-to-image one: looks come from captioned pictures, motion from plain videos.
2211.09800|2||InstructPix2Pix|Edits a picture by following a written instruction.
2505.13447|2||MeanFlow|Learns the average direction from noise to picture, so it can make a good image in a single step.
2503.20314|2||Wan|An openly released family of large video models that make video from text and from pictures.
hmm-tutorial|7||HMM tutorial|A step-by-step guide to hidden Markov models, which speech recognisers were built on before deep learning.
dnn-acoustic-models|7||DNN acoustic models|Four research groups report that deep networks beat the older method at matching sounds to speech.
1211.3711|7||RNN Transducer|Turns one sequence into another, such as audio into text, without being told which parts line up.
1512.02595|7||Deep Speech 2|One end-to-end network, trained on a lot of data, transcribes both English and Mandarin.
librispeech|7||LibriSpeech|Free read English speech from public-domain audiobooks, long a standard test for speech recognition.
2005.00341|7||Jukebox|Makes minutes of music with singing as raw audio, steered by artist, genre and lyrics.
2006.04558|7||FastSpeech 2|Makes speech all at once instead of piece by piece, with pitch, length and loudness fed in.
2106.06103|7||VITS|A single model, trained in one stage, turns text straight into natural-sounding audio.
2410.06885|7||F5-TTS|Text to speech that needs no timing model: it pads the text to the speech's length and cleans up noise.
1503.03578|3||LINE|Turns each node of a huge network into a short list of numbers, so linked nodes end up close together.
1312.6203|3||Spectral networks|Builds a sliding-window layer for data on a graph instead of a grid. An early step to graph networks.
2106.05234|3||Graphormer|A plain transformer does well on molecule graphs once it is told how far apart the nodes are.
2005.00687|3||Open Graph Benchmark|A shared set of large, realistic graph datasets with fixed scoring, so graph models can be compared fairly.
1806.01973|3||PinSage|A graph network for billions of items at Pinterest, which samples small neighbourhoods to make recommendations.
alphafold-3|8||AlphaFold 3|Predicts how proteins fit together with DNA, RNA and small molecules, placing the atoms with a diffusion model.
esmfold|8||ESMFold|A language model trained only on protein sequences learns enough to predict a protein's 3D shape.
proteinmpnn|8||ProteinMPNN|The reverse of folding: given a wanted protein shape, it writes a sequence that folds into it.
alphageometry|8||AlphaGeometry|Pairs a language model that suggests new points and lines with a rule-based prover, to solve olympiad geometry.
halicin|8||Halicin|A network learns which molecules stop bacteria growing, and helps find a new antibiotic.
tokamak-control|8||Tokamak control|An agent trained in simulation controls the magnets of a real fusion reactor and shapes its plasma.
neural-network-potentials|8||Neural network potentials|Learns the energy of a group of atoms from quantum calculations, then predicts it far faster.
1706.09516|9||CatBoost|Fixes a subtle leak in boosted trees, and handles category columns without manual work.
2012.07436|9||Informer|Makes transformers practical for long forecasts, by cutting the cost of attention.
prophet|9||Prophet|A forecast made of a trend, repeating seasons and holidays, which an analyst can adjust by hand.
item-based-filtering|9||Item-based filtering|Recommends things by finding items that the same people rated alike, instead of finding similar people.
youtube-recommendations|9||YouTube recommendations|Two networks: one picks a few hundred videos out of millions, the second ranks them.
factorization-machines|9||Factorization machines|Learns how every pair of features works together, even on very sparse data such as user and item ids.
1312.6199|10||Intriguing properties|A change too small to see can make a network give a wrong answer. The discovery of adversarial examples.
1312.6034|10||Saliency maps|Draws a map of which dots in a photo mattered most to the network's answer.
zoom-in-circuits|10||Circuits|Argues a network can be understood piece by piece: features with a meaning, joined into circuits.
2202.05262|10||ROME|Finds where a language model stores a fact, and changes the fact with a small edit to those weights.
1703.04730|10||Influence functions|Traces a model's answer back to the training examples most responsible for it.
1606.06565|10||AI safety problems|Lists five practical safety problems for learning systems, such as unwanted side effects and gaming the reward.
2401.05566|10||Sleeper agents|A model can be trained to behave well until it sees a trigger, and safety training fails to remove that.
td-gammon|4||TD-Gammon|A network taught itself backgammon by playing against itself, and reached the level of the best players.
alphastar|4||AlphaStar|Reaches Grandmaster level at StarCraft II by learning from human games, then from a league of its own agents.
2303.04137|4||Diffusion Policy|A robot chooses its movements by starting from noise and refining it into a short run of actions.
policy-gradient-theorem|4||Policy gradient theorem|Proves a simple form for how to improve a policy from experience. The basis of actor-critic methods.
information-theory|6||Information theory|Defines entropy and the bit, and proves the limits on squeezing a message and sending it over a noisy line.
samuels-checkers|6||Samuel's checkers|A checkers program that improves by playing against itself. One of the first programs to learn from experience.
id3|6||ID3 decision trees|Builds a decision tree from examples by splitting, each time, on the question that tells the most.
adaboost|6||AdaBoost|Combines many weak rules of thumb into one strong one, each new rule focusing on earlier mistakes.
em-algorithm|6||EM algorithm|A two-step recipe for fitting a model when part of the data is hidden: guess the hidden part, refit, repeat.
nearest-neighbour|6||Nearest neighbour|Copying the label of the nearest known example has, with enough data, at most twice the best possible error.""".splitlines():
    k, t, kind, short, say = l.split("|"); SAY[k] = (int(t), say); SHORT[k] = short
    if kind: KIND[k] = kind
# Older papers that one of the small models truly fits: the model's own notes name the method (Q-learning for "trying", nearest notes for "search"), or the paper is plainly of that kind.
for kind, some in {"trying": "td-learning q-learning 1312.5602 1509.06461 1710.02298 1509.02971 1801.01290 alphago-zero 1712.01815 1911.08265 2301.04104 1707.01495 2006.04779 1502.05477 1707.06347 1602.01783 reinforce 1506.02438",
                   "words": "1301.3781", "autoencoder": "1312.6114", "gan": "1406.2661 1511.06434 1701.07875 1611.07004 1703.10593 1812.04948", "convolutional": "1409.4842 1506.02640", "unet": "1411.4038", "recurrent": "1412.3555 1802.05365",
                   "network": "1412.6980 1502.03167 1607.06450 1503.02531", "diffusion": "1503.03585 2112.10752", "experts": "1701.06538 2401.04088", "graph": "1704.01212 1706.02216 1710.10903",
                   "transformer": "1409.0473 1907.11692 1910.10683 2001.08361 2203.15556 2205.14135 2302.13971 2304.02643 2501.12948", "search": "2004.04906 2005.11401", "agent": "2210.03629 2302.04761 2305.16291", "shrink": "2210.17323 2305.14314 1803.03635", "batch": "orca"}.items():
    for k in some.split(): assert k in SAY, k; KIND[k] = kind
# Papers about running a model cheaply sit with the others of that kind.
for k in "2210.17323 2309.06180 orca 2311.04934 2211.17192 2205.14135 2305.05176".split(): SAY[k] = (16, SAY[k][1])
# Papers that are not on arXiv: slug | year | authors | link | title. Each line was confirmed in the research notes.
meta = {k: dict(title=t, by=b, year=int(y), url=u) for k, y, b, u, t in (l.split("|") for l in """perceptron|1958|F. Rosenblatt|https://doi.org/10.1037/h0042519|The perceptron: A probabilistic model for information storage and organization in the brain
dropout|2014|Nitish Srivastava and 4 others|https://jmlr.org/papers/v15/srivastava14a.html|Dropout: A Simple Way to Prevent Neural Networks from Overfitting
hopfield|1982|J. J. Hopfield|https://doi.org/10.1073/pnas.79.8.2554|Neural networks and physical systems with emergent collective computational abilities
mcculloch-pitts|1943|Warren S. McCulloch and 1 other|https://link.springer.com/article/10.1007/BF02478259|A logical calculus of the ideas immanent in nervous activity
universal-approximation|1989|G. Cybenko|https://link.springer.com/article/10.1007/BF02551274|Approximation by superpositions of a sigmoidal function
relu|2011|Xavier Glorot and 2 others|https://proceedings.mlr.press/v15/glorot11a.html|Deep Sparse Rectifier Neural Networks
momentum|2013|Ilya Sutskever and 3 others|https://proceedings.mlr.press/v28/sutskever13.html|On the importance of initialization and momentum in deep learning
deep-autoencoder|2006|G. E. Hinton and 1 other|https://doi.org/10.1126/science.1127647|Reducing the Dimensionality of Data with Neural Networks
elman|1990|Jeffrey L. Elman|https://doi.org/10.1207/s15516709cog1402_1|Finding Structure in Time
monosemanticity|2023|Trenton Bricken and 23 others|https://transformer-circuits.pub/2023/monosemantic-features|Towards Monosemanticity: Decomposing Language Models With Dictionary Learning
gpt-2|2019|Alec Radford and 5 others|https://cdn.openai.com/better-language-models/language_models_are_unsupervised_multitask_learners.pdf|Language Models are Unsupervised Multitask Learners
glove|2014|Jeffrey Pennington and 2 others|https://aclanthology.org/D14-1162/|GloVe: Global Vectors for Word Representation
gpt-1|2018|Alec Radford and 3 others|https://cdn.openai.com/research-covers/language-unsupervised/language_understanding_paper.pdf|Improving Language Understanding by Generative Pre-Training
bengio-2003|2003|Yoshua Bengio and 3 others|https://www.jmlr.org/papers/v3/bengio03a.html|A Neural Probabilistic Language Model
lenet-5|1998|Yann LeCun and 3 others|https://doi.org/10.1109/5.726791|Gradient-Based Learning Applied to Document Recognition
neocognitron|1980|Kunihiko Fukushima|https://doi.org/10.1007/BF00344251|Neocognitron: A self-organizing neural network model for a mechanism of pattern recognition unaffected by shift in position
q-learning|1992|Christopher J.C.H. Watkins and Peter Dayan|https://link.springer.com/content/pdf/10.1007/BF00992698.pdf|Q-Learning
td-learning|1988|Richard S. Sutton|https://link.springer.com/content/pdf/10.1007/BF00115009.pdf|Learning to Predict by the Methods of Temporal Differences
reinforce|1992|Ronald J. Williams|https://link.springer.com/content/pdf/10.1007/BF00992696.pdf|Simple Statistical Gradient-Following Algorithms for Connectionist Reinforcement Learning
alphago-zero|2017|David Silver and 16 others|https://www.nature.com/articles/nature24270|Mastering the game of Go without human knowledge
uct|2006|Levente Kocsis and Csaba Szepesvári|https://link.springer.com/content/pdf/10.1007/11871842_29.pdf|Bandit Based Monte-Carlo Planning
ctc|2006|Alex Graves and 3 others|https://www.cs.toronto.edu/~graves/icml_2006.pdf|Connectionist Temporal Classification: Labelling Unsegmented Sequence Data with Recurrent Neural Networks
alphafold-2|2021|John Jumper and 33 others|https://www.nature.com/articles/s41586-021-03819-2|Highly accurate protein structure prediction with AlphaFold
transe|2013|Antoine Bordes and 4 others|https://papers.nips.cc/paper/2013/hash/1cecc7a77928ca8133fa24680a88d2f9-Abstract.html|Translating Embeddings for Modeling Multi-relational Data
rfdiffusion|2023|Joseph L. Watson and 27 others|https://www.nature.com/articles/s41586-023-06415-8|De novo design of protein structure and function with RFdiffusion
time-clocks|1978|Leslie Lamport|https://lamport.azurewebsites.net/pubs/pubs.html#time-clocks|Time, Clocks, and the Ordering of Events in a Distributed System
byzantine-generals|1982|Leslie Lamport and 2 others|https://lamport.azurewebsites.net/pubs/pubs.html#byz|The Byzantine Generals Problem
flp-impossibility|1985|Michael J. Fischer and 2 others|https://doi.org/10.1145/3149.214121|Impossibility of Distributed Consensus with One Faulty Process
paxos-made-simple|2001|Leslie Lamport|https://lamport.azurewebsites.net/pubs/pubs.html#paxos-simple|Paxos Made Simple
raft|2014|Diego Ongaro and John Ousterhout|https://www.usenix.org/conference/atc14/technical-sessions/presentation/ongaro|In Search of an Understandable Consensus Algorithm
pbft|1999|Miguel Castro and Barbara Liskov|https://www.usenix.org/legacy/events/osdi99/castro.html|Practical Byzantine Fault Tolerance
cap-theorem|2002|Seth Gilbert and Nancy Lynch|https://doi.org/10.1145/564585.564601|Brewer's Conjecture and the Feasibility of Consistent, Available, Partition-Tolerant Web Services
vector-clocks|1989|Friedemann Mattern|https://vs.inf.ethz.ch/publ/papers/VirtTimeGlobStates.pdf|Virtual Time and Global States of Distributed Systems
crdt|2011|Marc Shapiro and 3 others|https://doi.org/10.1007/978-3-642-24550-3_29|Conflict-free Replicated Data Types
chubby|2006|Mike Burrows|https://www.usenix.org/legacy/event/osdi06/tech/burrows.html|The Chubby Lock Service for Loosely-Coupled Distributed Systems
zookeeper|2010|Patrick Hunt and 3 others|https://www.usenix.org/conference/usenix-atc-10/zookeeper-wait-free-coordination-internet-scale-systems|ZooKeeper: Wait-free Coordination for Internet-scale Systems
gfs|2003|Sanjay Ghemawat and 2 others|https://doi.org/10.1145/945445.945450|The Google File System
bigtable|2006|Fay Chang and 8 others|https://www.usenix.org/legacy/event/osdi06/tech/chang.html|Bigtable: A Distributed Storage System for Structured Data
dynamo|2007|Giuseppe DeCandia and 8 others|https://doi.org/10.1145/1294261.1294281|Dynamo: Amazon's Highly Available Key-value Store
cassandra|2009|Avinash Lakshman and Prashant Malik|https://www.cs.cornell.edu/projects/ladis2009/program.htm|Cassandra - A Decentralized Structured Storage System
spanner|2012|James C. Corbett and 25 others|https://www.usenix.org/conference/osdi12/technical-sessions/presentation/corbett|Spanner: Google's Globally-Distributed Database
consistent-hashing|1997|David Karger and 5 others|https://doi.org/10.1145/258533.258660|Consistent Hashing and Random Trees: Distributed Caching Protocols for Relieving Hot Spots on the World Wide Web
chord|2001|Ion Stoica and 4 others|https://doi.org/10.1145/383059.383071|Chord: A Scalable Peer-to-peer Lookup Service for Internet Applications
lsm-tree|1996|Patrick O'Neil and 3 others|https://doi.org/10.1007/s002360050048|The Log-Structured Merge-Tree (LSM-Tree)
bloom-filter|1970|Burton H. Bloom|https://doi.org/10.1145/362686.362692|Space/Time Trade-offs in Hash Coding with Allowable Errors
b-tree|1972|R. Bayer and E. M. McCreight|https://doi.org/10.1007/BF00288683|Organization and Maintenance of Large Ordered Indexes
aries|1992|C. Mohan and 4 others|https://doi.org/10.1145/128765.128770|ARIES: A Transaction Recovery Method Supporting Fine-Granularity Locking and Partial Rollbacks Using Write-Ahead Logging
aurora|2017|Alexandre Verbitski and 9 others|https://www.amazon.science/publications/amazon-aurora-design-considerations-for-high-throughput-cloud-native-relational-databases|Amazon Aurora: Design Considerations for High Throughput Cloud-Native Relational Databases
mapreduce|2004|Jeffrey Dean and Sanjay Ghemawat|https://www.usenix.org/legacy/event/osdi04/tech/dean.html|MapReduce: Simplified Data Processing on Large Clusters
spark-rdd|2012|Matei Zaharia and 8 others|https://www.usenix.org/conference/nsdi12/technical-sessions/presentation/zaharia|Resilient Distributed Datasets: A Fault-Tolerant Abstraction for In-Memory Cluster Computing
dataflow-model|2015|Tyler Akidau and 10 others|https://doi.org/10.14778/2824032.2824076|The Dataflow Model: A Practical Approach to Balancing Correctness, Latency, and Cost in Massive-Scale, Unbounded, Out-of-Order Data Processing
kafka|2011|Jay Kreps and 2 others|https://www.microsoft.com/en-us/research/wp-content/uploads/2017/09/Kafka.pdf|Kafka: a Distributed Messaging System for Log Processing
dremel|2010|Sergey Melnik and 6 others|https://doi.org/10.14778/1920841.1920886|Dremel: Interactive Analysis of Web-Scale Datasets
pregel|2010|Grzegorz Malewicz and 6 others|https://research.google/pubs/pregel-a-system-for-large-scale-graph-processing/|Pregel: A System for Large-Scale Graph Processing
end-to-end|1984|J. H. Saltzer and 2 others|https://doi.org/10.1145/357401.357402|End-to-End Arguments in System Design
unix|1974|Dennis M. Ritchie and Ken Thompson|https://doi.org/10.1145/361011.361061|The UNIX Time-Sharing System
relational-model|1970|E. F. Codd|https://doi.org/10.1145/362384.362685|A Relational Model of Data for Large Shared Data Banks
bitcoin|2008|Satoshi Nakamoto|https://bitcoin.org/en/bitcoin-paper|Bitcoin: A Peer-to-Peer Electronic Cash System
kademlia|2002|Petar Maymounkov and David Mazières|https://doi.org/10.1007/3-540-45748-8_5|Kademlia: A Peer-to-Peer Information System Based on the XOR Metric
congestion-control|1988|V. Jacobson|https://doi.org/10.1145/52324.52356|Congestion Avoidance and Control
memcache|2013|Rajesh Nishtala and 12 others|https://www.usenix.org/conference/nsdi13/technical-sessions/presentation/nishtala|Scaling Memcache at Facebook
tao|2013|Nathan Bronson and 14 others|https://www.usenix.org/conference/atc13/technical-sessions/presentation/bronson|TAO: Facebook’s Distributed Data Store for the Social Graph
maglev|2016|Danielle E. Eisenbud and 9 others|https://www.usenix.org/conference/nsdi16/technical-sessions/presentation/eisenbud|Maglev: A Fast and Reliable Software Network Load Balancer
tail-at-scale|2013|Jeffrey Dean and Luiz André Barroso|https://research.google/pubs/the-tail-at-scale/|The Tail at Scale
seda|2001|Matt Welsh and 2 others|https://www.sosp.org/2001/program.html|SEDA: An Architecture for Well-Conditioned, Scalable Internet Services
rest|2000|Roy Thomas Fielding|https://ics.uci.edu/~fielding/pubs/dissertation/top.htm|Architectural Styles and the Design of Network-based Software Architectures
borg|2015|Abhishek Verma and 5 others|https://research.google/pubs/large-scale-cluster-management-at-google-with-borg/|Large-scale cluster management at Google with Borg
omega|2013|Malte Schwarzkopf and 3 others|https://research.google/pubs/omega-flexible-scalable-schedulers-for-large-compute-clusters/|Omega: flexible, scalable schedulers for large compute clusters
borg-omega-kubernetes|2016|Brendan Burns and 4 others|https://research.google/pubs/borg-omega-and-kubernetes/|Borg, Omega, and Kubernetes
mesos|2011|Benjamin Hindman and 7 others|https://www.usenix.org/conference/nsdi11/mesos-platform-fine-grained-resource-sharing-data-center|Mesos: A Platform for Fine-Grained Resource Sharing in the Data Center
firecracker|2020|Alexandru Agache and 7 others|https://www.usenix.org/conference/nsdi20/presentation/agache|Firecracker: Lightweight Virtualization for Serverless Applications
xen|2003|Paul Barham and 8 others|https://www.cl.cam.ac.uk/research/srg/netos/papers/2003-xensosp.pdf|Xen and the Art of Virtualization
above-the-clouds|2009|Michael Armbrust and 10 others|https://www2.eecs.berkeley.edu/Pubs/TechRpts/2009/EECS-2009-28.html|Above the Clouds: A Berkeley View of Cloud Computing
dapper|2010|Benjamin H. Sigelman and 7 others|https://research.google/pubs/dapper-a-large-scale-distributed-systems-tracing-infrastructure/|Dapper, a Large-Scale Distributed Systems Tracing Infrastructure
gorilla|2015|Tuomas Pelkonen and 6 others|https://www.vldb.org/pvldb/volumes/8/|Gorilla: A Fast, Scalable, In-Memory Time Series Database
internet-scale-services|2007|James Hamilton|https://www.usenix.org/conference/lisa-07/designing-and-deploying-internet-scale-services|On Designing and Deploying Internet-Scale Services
simple-testing|2014|Ding Yuan and 7 others|https://www.usenix.org/conference/osdi14/technical-sessions/presentation/yuan|Simple Testing Can Prevent Most Critical Failures: An Analysis of Production Failures in Distributed Data-Intensive Systems
why-internet-services-fail|2003|David Oppenheimer and 2 others|https://www.usenix.org/conference/usits-03/why-do-internet-services-fail-and-what-can-be-done-about-it|Why Do Internet Services Fail, and What Can Be Done About It?
hints|1983|Butler Lampson|https://www.microsoft.com/en-us/research/publication/hints-for-computer-system-design/|Hints for Computer System Design
canary-analysis-service|2018|Štěpán Davidovič and Betsy Beyer|https://research.google/pubs/canary-analysis-service/|Canary Analysis Service
f1|2013|Jeff Shute and 13 others|https://research.google/pubs/f1-a-distributed-sql-database-that-scales/|F1: A Distributed SQL Database That Scales
architecture-of-a-database-system|2007|Joseph M. Hellerstein and 2 others|https://dsf.berkeley.edu/papers/fntdb07-architecture.pdf|Architecture of a Database System
snapshot-isolation|1995|Hal Berenson and 5 others|https://arxiv.org/abs/cs/0701157|A Critique of ANSI SQL Isolation Levels
life-beyond-distributed-transactions|2007|Pat Helland|https://www.cidrdb.org/cidr2007/program.html|Life beyond Distributed Transactions: an Apostate's Opinion
what-goes-around-and-around|2024|Michael Stonebraker and Andrew Pavlo|https://sigmodrecord.org/2024/06/30/what-goes-around-comes-around-and-around/|What Goes Around Comes Around... And Around...
quic|2017|Adam Langley and 20 others|https://research.google/pubs/the-quic-transport-protocol-design-and-internet-scale-deployment/|The QUIC Transport Protocol: Design and Internet-Scale Deployment
akamai-network|2010|Erik Nygren and 2 others|https://people.cs.umass.edu/~ramesh/Site/PUBLICATIONS.html|The Akamai Network: A Platform for High-Performance Internet Applications
flash|1999|Vivek S. Pai and 2 others|https://www.usenix.org/conference/1999-usenix-annual-technical-conference/flash-efficient-and-portable-web-server|Flash: An Efficient and Portable Web Server
power-of-two-choices|2001|Michael Mitzenmacher|https://www.eecs.harvard.edu/~michaelm/postscripts/tpds2001.pdf|The Power of Two Choices in Randomized Load Balancing
zanzibar|2019|Ruoming Pang and 13 others|https://www.usenix.org/conference/atc19/presentation/pang|Zanzibar: Google’s Consistent, Global Authorization System
kraken|2016|Kaushik Veeraraghavan and 9 others|https://www.usenix.org/conference/osdi16/technical-sessions/presentation/veeraraghavan|Kraken: Leveraging Live Traffic Tests to Identify and Resolve Resource Utilization Bottlenecks in Large Scale Web Services
autopilot|2007|Michael Isard|https://www.microsoft.com/en-us/research/publication/autopilot-automatic-data-center-management/|Autopilot: Automatic Data Center Management
live-migration|2005|Christopher Clark and 7 others|https://www.usenix.org/conference/nsdi-05/live-migration-virtual-machines|Live Migration of Virtual Machines
monarch|2020|Colin Adams and 13 others|https://research.google/pubs/monarch-googles-planet-scale-in-memory-time-series-database/|Monarch: Google's Planet-Scale In-Memory Time Series Database
crash-only|2003|George Candea and Armando Fox|https://www.usenix.org/conference/hotos-ix/crash-only-software|Crash-Only Software
holistic-config|2015|Chunqiang Tang and 7 others|https://sigops.org/s/conferences/sosp/2015/current/2015-Monterey/printable/008-tang.pdf|Holistic Configuration Management at Facebook
metastable-failures|2021|Nathan Bronson and 3 others|https://sigops.org/s/conferences/hotos/2021/|Metastable Failures in Distributed Systems
why-do-computers-stop|1985|Jim Gray|https://jimgray.azurewebsites.net/papers/TandemTR85.7_WhyDoComputersStop.pdf|Why Do Computers Stop and What Can Be Done About It?
orca|2022|Gyeong-In Yu and 4 others|https://www.usenix.org/conference/osdi22/presentation/yu|Orca: A Distributed Serving System for Transformer-Based Generative Models
optimal-brain-damage|1989|Yann LeCun and 2 others|https://proceedings.neurips.cc/paper/1989/hash/6c9882bbac1c7093bd25041881277658-Abstract.html|Optimal Brain Damage
nexus|2019|Haichen Shen and 7 others|https://doi.org/10.1145/3341301.3359658|Nexus: A GPU Cluster Engine for Accelerating DNN-Based Video Analysis
theano|2010|James Bergstra and 8 others|https://doi.org/10.25080/Majora-92bf1922-003|Theano: A CPU and GPU Math Compiler in Python
parameter-server|2014|Mu Li and 8 others|https://www.usenix.org/conference/osdi14/technical-sessions/presentation/li_mu|Scaling Distributed Machine Learning with the Parameter Server
jax|2018|Roy Frostig and 2 others|https://mlsys.org/Conferences/doc/2018/146.pdf|Compiling machine learning programs via high-level tracing
llvm|2004|Chris Lattner and Vikram Adve|https://llvm.org/pubs/2004-01-30-CGO-LLVM.html|LLVM: A Compilation Framework for Lifelong Program Analysis & Transformation
halide|2013|Jonathan Ragan-Kelley and 5 others|https://doi.org/10.1145/2491956.2462176|Halide: A Language and Compiler for Optimizing Parallelism, Locality, and Recomputation in Image Processing Pipelines
taco|2017|Fredrik Kjolstad and 4 others|https://doi.org/10.1145/3133901|The Tensor Algebra Compiler
triton|2019|Philippe Tillet and 2 others|https://doi.org/10.1145/3315508.3329973|Triton: An Intermediate Language and Compiler for Tiled Neural Network Computations
taso|2019|Zhihao Jia and 5 others|https://doi.org/10.1145/3341301.3359630|TASO: Optimizing Deep Learning Computation with Automatic Generation of Graph Substitutions
pytorch-2|2024|Jason Ansel and 48 others|https://doi.org/10.1145/3620665.3640366|PyTorch 2: Faster Machine Learning Through Dynamic Python Bytecode Transformation and Graph Compilation
diannao|2014|Tianshi Chen and 6 others|https://doi.org/10.1145/2541940.2541967|DianNao: A Small-Footprint High-Throughput Accelerator for Ubiquitous Machine-Learning
catapult|2014|Andrew Putnam and 22 others|https://doi.org/10.1109/ISCA.2014.6853195|A Reconfigurable Fabric for Accelerating Large-Scale Datacenter Services
eyeriss|2016|Yu-Hsin Chen and 3 others|https://doi.org/10.1109/JSSC.2016.2616357|Eyeriss: An Energy-Efficient Reconfigurable Accelerator for Deep Convolutional Neural Networks
brainwave|2018|Jeremy Fowers and 19 others|https://doi.org/10.1109/ISCA.2018.00012|A Configurable Cloud-Scale DNN Processor for Real-Time AI
groq-tsp|2020|Dennis Abts and 30 others|https://doi.org/10.1109/ISCA45697.2020.00023|Think Fast: A Tensor Streaming Processor (TSP) for Accelerating Deep Learning Workloads
blas|1979|C. L. Lawson and 3 others|https://doi.org/10.1145/355841.355847|Basic Linear Algebra Subprograms for Fortran Usage
level3-blas|1990|Jack J. Dongarra and 3 others|https://doi.org/10.1145/77626.79170|A set of level 3 basic linear algebra subprograms
lapack|1990|E. Anderson and 9 others|https://doi.org/10.1109/SUPERC.1990.129995|LAPACK: A portable linear algebra library for high-performance computers
atlas|1998|R. Clint Whaley and Jack J. Dongarra|https://doi.org/10.1109/SC.1998.10004|Automatically Tuned Linear Algebra Software
gotoblas|2008|Kazushige Goto and Robert A. van de Geijn|https://doi.org/10.1145/1356052.1356053|Anatomy of High-Performance Matrix Multiplication
blis|2015|Field G. Van Zee and Robert A. van de Geijn|https://doi.org/10.1145/2764454|BLIS: A Framework for Rapidly Instantiating BLAS Functionality
strassen|1969|Volker Strassen|https://doi.org/10.1007/BF02165411|Gaussian elimination is not optimal
cache-blocking|1991|Monica S. Lam and 2 others|https://doi.org/10.1145/106972.106981|The cache performance and optimizations of blocked algorithms
cache-oblivious|1999|Matteo Frigo and 3 others|https://doi.org/10.1109/SFFCS.1999.814600|Cache-Oblivious Algorithms
fftw3|2005|Matteo Frigo and Steven G. Johnson|https://doi.org/10.1109/JPROC.2004.840301|The Design and Implementation of FFTW3
goldberg-floating-point|1991|David Goldberg|https://doi.org/10.1145/103162.103163|What every computer scientist should know about floating-point arithmetic
kahan-summation|1965|W. Kahan|https://doi.org/10.1145/363707.363723|Pracniques: further remarks on reducing truncation errors
brook|2004|Ian Buck and 6 others|https://doi.org/10.1145/1015706.1015800|Brook for GPUs: Stream Computing on Graphics Hardware
cuda|2008|John Nickolls and 3 others|https://doi.org/10.1145/1365490.1365500|Scalable Parallel Programming with CUDA
gpu-computing|2008|John D. Owens and 5 others|https://doi.org/10.1109/JPROC.2008.917757|GPU Computing
opencl|2010|John E. Stone and 2 others|https://doi.org/10.1109/MCSE.2010.69|OpenCL: A Parallel Programming Standard for Heterogeneous Computing Systems
gpu-scan-primitives|2007|Shubhabrata Sengupta and 3 others|https://doi.org/10.2312/EGGH/EGGH07/097-106|Scan Primitives for GPU Computing
gpu-spmv|2009|Nathan Bell and Michael Garland|https://research.nvidia.com/publication/2009-11_implementing-sparse-matrix-vector-multiplication-throughput-oriented-processors|Implementing Sparse Matrix-Vector Multiplication on Throughput-Oriented Processors
magma|2010|Stanimire Tomov and 2 others|https://doi.org/10.1016/j.parco.2009.12.005|Towards dense linear algebra for hybrid GPU accelerated manycore systems
chellapilla-convnets|2006|Kumar Chellapilla and 2 others|https://inria.hal.science/inria-00112631|High Performance Convolutional Neural Networks for Document Processing
raina-gpu-learning|2009|Rajat Raina and 2 others|https://doi.org/10.1145/1553374.1553486|Large-scale Deep Unsupervised Learning using Graphics Processors
amdahls-law|1967|Gene M. Amdahl|https://doi.org/10.1145/1465482.1465560|Validity of the single processor approach to achieving large scale computing capabilities
gustafsons-law|1988|John L. Gustafson|https://doi.org/10.1145/42411.42415|Reevaluating Amdahl's law
flynn-taxonomy|1972|Michael J. Flynn|https://doi.org/10.1109/TC.1972.5009071|Some Computer Organizations and Their Effectiveness
mpi|1993|The MPI Forum|https://doi.org/10.1145/169627.169855|MPI: a message passing interface
work-stealing|1994|Robert D. Blumofe and Charles E. Leiserson|https://doi.org/10.1109/SFCS.1994.365680|Scheduling multithreaded computations by work stealing
openmp|1998|L. Dagum and R. Menon|https://doi.org/10.1109/99.660313|OpenMP: an industry standard API for shared-memory programming
slp-vectorization|2000|Samuel Larsen and Saman Amarasinghe|https://doi.org/10.1145/349299.349320|Exploiting Superword Level Parallelism with Multimedia Instruction Sets
view-from-berkeley|2006|Krste Asanović and 10 others|https://www2.eecs.berkeley.edu/Pubs/TechRpts/2006/EECS-2006-183.html|The Landscape of Parallel Computing Research: A View from Berkeley
amdahl-multicore|2008|Mark D. Hill and Michael R. Marty|https://doi.org/10.1109/MC.2008.209|Amdahl's Law in the Multicore Era
roofline|2009|Samuel Williams and 2 others|https://doi.org/10.1145/1498765.1498785|Roofline: an insightful visual performance model for multicore architectures
dark-silicon|2011|Hadi Esmaeilzadeh and 4 others|https://doi.org/10.1145/2000064.2000108|Dark Silicon and the End of Multicore Scaling
new-golden-age|2019|John L. Hennessy and David A. Patterson|https://doi.org/10.1145/3282307|A new golden age for computer architecture
optimal-brain-surgeon|1992|Babak Hassibi and David G. Stork|https://proceedings.neurips.cc/paper/1992/hash/303ed4c69846ab36c2904d3ba8573050-Abstract.html|Second order derivatives for network pruning: Optimal Brain Surgeon
model-compression|2006|Cristian Buciluǎ and 2 others|https://doi.org/10.1145/1150402.1150464|Model compression
cooley-tukey-fft|1965|James W. Cooley and John W. Tukey|https://doi.org/10.1090/S0025-5718-1965-0178586-1|An algorithm for the machine calculation of complex Fourier series
memory-wall|1995|Wm. A. Wulf and Sally A. McKee|https://doi.org/10.1145/216585.216588|Hitting the memory wall: implications of the obvious
computing-energy-problem|2014|Mark Horowitz|https://doi.org/10.1109/ISSCC.2014.6757323|Computing's energy problem (and what we can do about it)
distbelief|2012|Jeffrey Dean and 11 others|https://papers.nips.cc/paper/2012/hash/6aca97005c68f1206823815f66102863-Abstract.html|Large Scale Distributed Deep Networks
distributed-snapshots|1985|K. Mani Chandy and Leslie Lamport|https://doi.org/10.1145/214451.214456|Distributed Snapshots: Determining Global States of Distributed Systems
epidemic-algorithms|1987|Alan Demers and 8 others|https://doi.org/10.1145/41840.41841|Epidemic Algorithms for Replicated Database Maintenance
vr-revisited|2012|Barbara Liskov and James Cowling|https://dspace.mit.edu/handle/1721.1/71763|Viewstamped Replication Revisited
linearizability|1990|Maurice P. Herlihy and Jeannette M. Wing|https://doi.org/10.1145/78969.78972|Linearizability: A Correctness Condition for Concurrent Objects
state-machine-approach|1990|Fred B. Schneider|https://doi.org/10.1145/98163.98167|Implementing Fault-Tolerant Services Using the State Machine Approach: A Tutorial
chain-replication|2004|Robbert van Renesse and Fred B. Schneider|https://www.usenix.org/conference/osdi-04/chain-replication-supporting-high-throughput-and-availability|Chain Replication for Supporting High Throughput and Availability
drf|2011|Ali Ghodsi and 5 others|https://www.usenix.org/conference/nsdi11/dominant-resource-fairness-fair-allocation-multiple-resource-types|Dominant Resource Fairness: Fair Allocation of Multiple Resource Types
cockroachdb|2020|Rebecca Taft and 16 others|https://doi.org/10.1145/3318464.3386134|CockroachDB: The Resilient Geo-Distributed SQL Database
dynamodb-2022|2022|Mostafa Elhemali and 14 others|https://www.usenix.org/conference/atc22/presentation/elhemali|Amazon DynamoDB: A Scalable, Predictably Performant, and Fully Managed NoSQL Database Service
protection-of-information|1975|J. H. Saltzer and M. D. Schroeder|https://doi.org/10.1109/PROC.1975.9939|The Protection of Information in Computer Systems
access-path-selection|1979|P. Griffiths Selinger and 4 others|https://doi.org/10.1145/582095.582099|Access Path Selection in a Relational Database Management System
darpa-design-philosophy|1988|David D. Clark|https://doi.org/10.1145/52324.52336|The Design Philosophy of the DARPA Internet Protocols
dns-development|1988|P. Mockapetris and Kevin J. Dunlap|https://doi.org/10.1145/52324.52338|Development of the Domain Name System
c-store|2005|Mike Stonebraker and 13 others|https://www.vldb.org/archives/website/2005/program/paper/thu/p553-stonebraker.pdf|C-Store: A Column-oriented DBMS
haystack|2010|Doug Beaver and 4 others|https://www.usenix.org/conference/osdi10/finding-needle-haystack-facebooks-photo-storage|Finding a Needle in Haystack: Facebook's Photo Storage
bbr|2016|Neal Cardwell and 4 others|https://research.google/pubs/bbr-congestion-based-congestion-control-2/|BBR: Congestion-Based Congestion Control
lets-encrypt|2019|Josh Aas and 11 others|https://doi.org/10.1145/3319535.3363192|Let's Encrypt: An Automated Certificate Authority to Encrypt the Entire Web
serverless-in-the-wild|2020|Mohammad Shahrad and 9 others|https://www.usenix.org/conference/atc20/presentation/shahrad|Serverless in the Wild: Characterizing and Optimizing the Serverless Workload at a Large Cloud Provider
bm25|2009|Stephen Robertson and Hugo Zaragoza|https://doi.org/10.1561/1500000019|The Probabilistic Relevance Framework: BM25 and Beyond
lstm|1997|Sepp Hochreiter and Jürgen Schmidhuber|https://doi.org/10.1162/neco.1997.9.8.1735|Long Short-Term Memory
bleu|2002|Kishore Papineni and 3 others|https://aclanthology.org/P02-1040/|Bleu: a Method for Automatic Evaluation of Machine Translation
gnn-model|2009|F. Scarselli and 4 others|https://doi.org/10.1109/TNN.2008.2005605|The Graph Neural Network Model
alphago|2016|David Silver and 19 others|https://doi.org/10.1038/nature16961|Mastering the game of Go with deep neural networks and tree search
glorot-init|2010|Xavier Glorot and Yoshua Bengio|https://proceedings.mlr.press/v9/glorot10a.html|Understanding the difficulty of training deep feedforward neural networks
adagrad|2011|John Duchi and 2 others|https://jmlr.org/papers/v12/duchi11a.html|Adaptive Subgradient Methods for Online Learning and Stochastic Optimization
turing-test|1950|A. M. Turing|https://doi.org/10.1093/mind/LIX.236.433|Computing Machinery and Intelligence
valiant-pac|1984|L. G. Valiant|https://doi.org/10.1145/1968.1972|A theory of the learnable
boltzmann-machine|1985|David H. Ackley and 2 others|https://doi.org/10.1207/s15516709cog0901_7|A Learning Algorithm for Boltzmann Machines
backprop|1986|David E. Rumelhart and 2 others|https://doi.org/10.1038/323533a0|Learning representations by back-propagating errors
svm|1995|Corinna Cortes and Vladimir Vapnik|https://doi.org/10.1007/BF00994018|Support-vector networks
alphatensor|2022|Alhussein Fawzi and 12 others|https://doi.org/10.1038/s41586-022-05172-4|Discovering faster matrix multiplication algorithms with reinforcement learning
gnome|2023|Amil Merchant and 5 others|https://doi.org/10.1038/s41586-023-06735-9|Scaling deep learning for materials discovery
gradient-boosting|2001|Jerome H. Friedman|https://doi.org/10.1214/aos/1013203451|Greedy function approximation: A gradient boosting machine
random-forests|2001|Leo Breiman|https://doi.org/10.1023/A:1010933404324|Random Forests
matrix-factorization|2009|Yehuda Koren and 2 others|https://doi.org/10.1109/MC.2009.263|Matrix Factorization Techniques for Recommender Systems
lightgbm|2017|Guolin Ke and 7 others|https://papers.nips.cc/paper/2017/hash/6449f44a102fde848669bdd9eb6b76fa-Abstract.html|LightGBM: A Highly Efficient Gradient Boosting Decision Tree
conjugate-gradients|1952|M.R. Hestenes and E. Stiefel|https://doi.org/10.6028/jres.049.044|Methods of conjugate gradients for solving linear systems
moores-law|1965|G.E. Moore|https://doi.org/10.1109/JPROC.1998.658762|Cramming More Components Onto Integrated Circuits
dennard-scaling|1974|R.H. Dennard and 5 others|https://doi.org/10.1109/JSSC.1974.1050511|Design of ion-implanted MOSFET's with very small physical dimensions
cots-hpc|2013|Adam Coates and 5 others|https://proceedings.mlr.press/v28/coates13.html|Deep learning with COTS HPC systems
dadiannao|2014|Yunji Chen and 10 others|https://doi.org/10.1109/MICRO.2014.58|DaDianNao: A Machine-Learning Supercomputer
truenorth|2014|Paul A. Merolla and 19 others|https://doi.org/10.1126/science.1254642|A million spiking-neuron integrated circuit with a scalable communication network and interface
fpga-accelerator|2015|Chen Zhang and 5 others|https://doi.org/10.1145/2684746.2689060|Optimizing FPGA-based Accelerator Design for Deep Convolutional Neural Networks
room-at-the-top|2020|Charles E. Leiserson and 6 others|https://doi.org/10.1126/science.aam9744|There's plenty of room at the Top: What will drive computer performance after Moore's law?
wengert-list|1964|R. E. Wengert|https://doi.org/10.1145/355586.364791|A simple automatic derivative evaluation program
pandas|2010|Wes McKinney|https://doi.org/10.25080/Majora-92bf1922-00a|Data Structures for Statistical Computing in Python
libsvm|2011|Chih-Chung Chang and Chih-Jen Lin|https://doi.org/10.1145/1961189.1961199|LIBSVM: A library for support vector machines
random-search|2012|James Bergstra and Yoshua Bengio|https://www.jmlr.org/papers/v13/bergstra12a.html|Random Search for Hyper-Parameter Optimization
hidden-technical-debt|2015|D. Sculley and 9 others|https://papers.nips.cc/paper_files/paper/2015/hash/86df7dcfd896fcaf2674f757a2463eba-Abstract.html|Hidden Technical Debt in Machine Learning Systems
matplotlib|2007|John D. Hunter|https://doi.org/10.1109/MCSE.2007.55|Matplotlib: A 2D Graphics Environment
rpc|1984|Andrew D. Birrell and Bruce Jay Nelson|https://doi.org/10.1145/2080.357392|Implementing remote procedure calls
raid|1988|David A. Patterson and 2 others|https://doi.org/10.1145/50202.50214|A case for redundant arrays of inexpensive disks (RAID)
log-structured-fs|1992|Mendel Rosenblum and John K. Ousterhout|https://doi.org/10.1145/146941.146943|The design and implementation of a log-structured file system
failure-detectors|1996|Tushar Deepak Chandra and Sam Toueg|https://doi.org/10.1145/226643.226647|Unreliable failure detectors for reliable distributed systems
ceph|2006|Sage A. Weil and 4 others|https://www.usenix.org/conference/osdi-06/ceph-scalable-high-performance-distributed-file-system|Ceph: A Scalable, High-Performance Distributed File System
hdfs|2010|Konstantin Shvachko and 3 others|https://doi.org/10.1109/MSST.2010.5496972|The Hadoop Distributed File System
percolator|2010|Daniel Peng and Frank Dabek|https://www.usenix.org/legacy/event/osdi10/tech/|Large-scale Incremental Processing Using Distributed Transactions and Notifications
spark-streaming|2013|Matei Zaharia and 5 others|https://doi.org/10.1145/2517349.2522737|Discretized streams: fault-tolerant streaming computation at scale
snowflake|2016|Benoit Dageville and 17 others|https://doi.org/10.1145/2882903.2903741|The Snowflake Elastic Data Warehouse
first-tcp|1974|V. Cerf and R. Kahn|https://doi.org/10.1109/TCOM.1974.1092259|A Protocol for Packet Network Intercommunication
diffie-hellman|1976|W. Diffie and M. Hellman|https://doi.org/10.1109/TIT.1976.1055638|New directions in cryptography
rsa|1978|R. L. Rivest and 2 others|https://doi.org/10.1145/359340.359342|A method for obtaining digital signatures and public-key cryptosystems
database-recovery|1983|Theo Haerder and Andreas Reuter|https://doi.org/10.1145/289.291|Principles of transaction-oriented database recovery
google-search|1998|Sergey Brin and Lawrence Page|https://doi.org/10.1016/S0169-7552%2898%2900110-X|The anatomy of a large-scale hypertextual Web search engine
fat-tree|2008|Mohammad Al-Fares and 2 others|https://doi.org/10.1145/1402958.1402967|A scalable, commodity data center network architecture
openflow|2008|Nick McKeown and 7 others|https://doi.org/10.1145/1355734.1355746|OpenFlow: enabling innovation in campus networks
duckdb|2019|Mark Raasveldt and Hannes Mühleisen|https://doi.org/10.1145/3299869.3320212|DuckDB: an Embeddable Analytical Database
indicnlpsuite|2020|Divyanshu Kakwani and 6 others|https://aclanthology.org/2020.findings-emnlp.445/|IndicNLPSuite: Monolingual Corpora, Evaluation Benchmarks and Pre-trained Multilingual Language Models for Indian Languages
ibm-models|1993|Peter F. Brown and 3 others|https://aclanthology.org/J93-2003/|The Mathematics of Statistical Machine Translation: Parameter Estimation
latent-semantic-analysis|1990|Scott Deerwester and 4 others|https://doi.org/10.1002/%28SICI%291097-4571%28199009%2941:6%3C391::AID-ASI1%3E3.0.CO;2-9|Indexing by latent semantic analysis
inverse-document-frequency|1972|Karen Sparck Jones|https://doi.org/10.1108/eb026526|A statistical interpretation of term specificity and its application in retrieval
rouge|2004|Chin-Yew Lin|https://aclanthology.org/W04-1013/|ROUGE: A Package for Automatic Evaluation of Summaries
penn-treebank|1993|Mitchell P. Marcus and 2 others|https://aclanthology.org/J93-2004/|Building a Large Annotated Corpus of English: The Penn Treebank
natural-questions|2019|Tom Kwiatkowski and 17 others|https://aclanthology.org/Q19-1026/|Natural Questions: A Benchmark for Question Answering Research
stochastic-approximation|1951|Herbert Robbins and Sutton Monro|https://doi.org/10.1214/aoms/1177729586|A Stochastic Approximation Method
curriculum-learning|2009|Yoshua Bengio and 3 others|https://doi.org/10.1145/1553374.1553380|Curriculum learning
viola-jones|2001|P. Viola and M. Jones|https://doi.org/10.1109/CVPR.2001.990517|Rapid object detection using a boosted cascade of simple features
sift|2004|David G. Lowe|https://doi.org/10.1023/B:VISI.0000029664.99615.94|Distinctive Image Features from Scale-Invariant Keypoints
imagenet|2009|Jia Deng and 5 others|https://doi.org/10.1109/CVPR.2009.5206848|ImageNet: A large-scale hierarchical image database
hmm-tutorial|1989|L.R. Rabiner|https://doi.org/10.1109/5.18626|A tutorial on hidden Markov models and selected applications in speech recognition
dnn-acoustic-models|2012|Geoffrey Hinton and 10 others|https://doi.org/10.1109/MSP.2012.2205597|Deep Neural Networks for Acoustic Modeling in Speech Recognition: The Shared Views of Four Research Groups
librispeech|2015|Vassil Panayotov and 3 others|https://doi.org/10.1109/ICASSP.2015.7178964|Librispeech: An ASR corpus based on public domain audio books
alphafold-3|2024|Josh Abramson and 47 others|https://doi.org/10.1038/s41586-024-07487-w|Accurate structure prediction of biomolecular interactions with AlphaFold 3
esmfold|2023|Zeming Lin and 14 others|https://doi.org/10.1126/science.ade2574|Evolutionary-scale prediction of atomic-level protein structure with a language model
proteinmpnn|2022|J. Dauparas and 21 others|https://doi.org/10.1126/science.add2187|Robust deep learning–based protein sequence design using ProteinMPNN
alphageometry|2024|Trieu H. Trinh and 4 others|https://doi.org/10.1038/s41586-023-06747-5|Solving olympiad geometry without human demonstrations
halicin|2020|Jonathan M. Stokes and 19 others|https://doi.org/10.1016/j.cell.2020.01.021|A Deep Learning Approach to Antibiotic Discovery
tokamak-control|2022|Jonas Degrave and 30 others|https://doi.org/10.1038/s41586-021-04301-9|Magnetic control of tokamak plasmas through deep reinforcement learning
neural-network-potentials|2007|Jörg Behler and Michele Parrinello|https://doi.org/10.1103/PhysRevLett.98.146401|Generalized Neural-Network Representation of High-Dimensional Potential-Energy Surfaces
prophet|2018|Sean J. Taylor and Benjamin Letham|https://doi.org/10.1080/00031305.2017.1380080|Forecasting at Scale
item-based-filtering|2001|Badrul Sarwar and 3 others|https://doi.org/10.1145/371920.372071|Item-based collaborative filtering recommendation algorithms
youtube-recommendations|2016|Paul Covington and 2 others|https://doi.org/10.1145/2959100.2959190|Deep Neural Networks for YouTube Recommendations
factorization-machines|2010|Steffen Rendle|https://doi.org/10.1109/ICDM.2010.127|Factorization Machines
zoom-in-circuits|2020|Chris Olah and 5 others|https://doi.org/10.23915/distill.00024.001|Zoom In: An Introduction to Circuits
td-gammon|1995|Gerald Tesauro|https://doi.org/10.1145/203330.203343|Temporal difference learning and TD-Gammon
alphastar|2019|Oriol Vinyals and 41 others|https://doi.org/10.1038/s41586-019-1724-z|Grandmaster level in StarCraft II using multi-agent reinforcement learning
policy-gradient-theorem|1999|Richard S. Sutton and 3 others|https://proceedings.neurips.cc/paper/1999/hash/464d828b85b0bed98e80ade0a5c43b0f-Abstract.html|Policy Gradient Methods for Reinforcement Learning with Function Approximation
information-theory|1948|C. E. Shannon|https://doi.org/10.1002/j.1538-7305.1948.tb01338.x|A Mathematical Theory of Communication
samuels-checkers|1959|A. L. Samuel|https://doi.org/10.1147/rd.33.0210|Some Studies in Machine Learning Using the Game of Checkers
id3|1986|J. R. Quinlan|https://doi.org/10.1007/BF00116251|Induction of decision trees
adaboost|1997|Yoav Freund and Robert E Schapire|https://doi.org/10.1006/jcss.1997.1504|A Decision-Theoretic Generalization of On-Line Learning and an Application to Boosting
em-algorithm|1977|A. P. Dempster and 2 others|https://doi.org/10.1111/j.2517-6161.1977.tb01600.x|Maximum Likelihood from Incomplete Data Via the EM Algorithm
nearest-neighbour|1967|T. Cover and P. Hart|https://doi.org/10.1109/TIT.1967.1053964|Nearest neighbor pattern classification""".splitlines())}
meta["alexnet"] = dict(title="ImageNet Classification with Deep Convolutional Neural Networks", by="Alex Krizhevsky and 2 others", year=2012, url="https://papers.nips.cc/paper/2012/hash/c399862d3b9d6b76c8436e924a68c45b-Abstract.html")
for e in "".join(open(f, encoding="utf8").read() for f in sorted(glob.glob(f"{folder}/meta*.xml"))).split("<entry>")[1:]:
    get = lambda k: re.sub(r"\s+", " ", html.unescape(re.search(f"<{k}>(.*?)</{k}>", e, re.S)[1])).strip()
    i = re.search(r"abs/([\w./-]+?)v\d+<", e)[1]; names = [html.unescape(n) for n in re.findall(r"<name>(.*?)</name>", e)]
    meta[i] = dict(title=get("title"), by=f"{names[0]} and {len(names) - 1} others" if len(names) > 2 else " and ".join(names), year=int(get("published")[:4]))
# arXiv's record leaves out one of this paper's 76 authors; the publisher's record and the paper's first page list them all.
meta["1704.04760"]["by"] = "Norman P. Jouppi and 75 others"
# Titles that are short, or hidden inside other titles, must follow their last author's name.
KEY = {"1406.2661": r"bengio.{0,12}generativeadversarialnet", "1607.06450": r"hinton.{0,12}layernormalization", "1703.06870": r"girshick.{0,12}maskrcnn", "1701.07875": r"bottou.{0,12}wassersteing", "1409.1556": r"verydeepconvolutionalnetworksforlarge", "1710.10903": r"bengio.{0,12}graphattentionnetworks", "1704.01212": r"neuralmessagepassingforquantum", "1409.4842": r"goingdeeperwithconvolutions", "1506.02640": r"youonlylookonceunified", "1703.10593": r"unpairedimagetoimagetranslation", "1503.02531": r"distillingtheknowledgeinaneural", "1301.3781": r"efficientestimationofwordrep", "1712.01815": r"masteringchessandshogi", "2201.03545": r"convnetforthe2020s", "2304.02643": r"dollar.{0,30}segmentanything", "2401.04088": r"mixtralofexperts", "1511.06434": r"unsupervisedrepresentationlearningwithdeepconv", "1411.4038": r"fullyconvolutionalnetworksforsemantic", "1602.01783": r"asynchronousmethodsfordeep",
       "q-learning": r"dayan.{0,12}qlearning", "1504.08083": r"girshick.{0,12}fastrcnn", "1803.08494": r"he.{0,12}groupnormalization", "2303.01469": r"sutskever.{0,12}consistencymodels", "1410.5401": r"danihelka.{0,12}neuralturingmachines", "elman": r"elman.{0,12}findingstructureintime", "1411.1784": r"osindero.{0,12}conditionalgenerativeadversarialnets", "2305.10601": r"treeofthoughtsdeliberate", "gpu-computing": r"phillips.{0,12}gpucomputing", "1907.10597": r"etzioni.{0,12}greenai", "mpi": r"mpiamessagepassinginterface(?!standard)"}
KEY.update({"lstm": r"schmidhuber.{0,12}longshorttermmemory", "1803.10122": r"schmidhuber.{0,12}worldmodels", "random-forests": r"breiman.{0,12}randomforests", "model-compression": r"niculescumizil.{0,12}modelcompression", "2204.03458": r"fleet.{0,12}videodiffusionmodels", "curriculum-learning": r"weston.{0,12}curriculumlearning", "factorization-machines": r"rendle.{0,12}factorizationmachines"})
ids = sorted(SAY, key=lambda i: (meta[i]["year"], i)); links = []
silent = []
for a in ids:
    f = f"{folder}/{'alexnet_toronto' if a == 'alexnet' else a}.txt"; t = open(f, encoding="utf8", errors="replace").read() if os.path.exists(f) else ""; start = re.search(r"References|REFERENCES|Bibliography", t)
    if not start: silent.append(a); continue
    own = bare(t[start.start():]); links += [(ids.index(a), ids.index(b)) for b in ids if a != b and re.search(KEY.get(b, bare(meta[b]["title"])[:46]), own)]
# A later version of a paper can name work that came out after its first version. Those are left out, so every line runs from newer to older.
late = [(ids[a], ids[b]) for a, b in links if meta[ids[a]]["year"] < meta[ids[b]]["year"]]; links = [(a, b) for a, b in links if meta[ids[a]]["year"] >= meta[ids[b]]["year"]]
was = json.load(open("data/map.json", encoding="utf8")); old = [q["id"] for q in was["papers"]]; before = {(ids.index(old[a]), ids.index(old[b])) for a, b in was["links"] if old[a] in ids and old[b] in ids}
print("no reference list read for", silent); print("left out, older names newer:", late); print(len(before - set(links)), "links kept from the earlier run only,", len(set(links) - before), "new")
links = sorted({*links, *before})
# Three fields, each a run of topics. Topics of one field start side by side, so a field is one region of the ball.
FIELDS = [("AI models", [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10]), ("AI inference", [16, 14, 15]), ("Backend", [12, 11, 13])]
place = [t for _, some in FIELDS for t in some]; assert sorted(place) == list(range(len(TOPICS)))
# Linked papers pull together and all papers push apart, on the surface of a ball. Each topic starts from its own side.
rng = np.random.default_rng(3); n = len(ids); topic = np.array([SAY[i][0] for i in ids]); g = np.arange(len(TOPICS)) + 0.5; phi = np.arccos(1 - 2 * g / len(TOPICS)); turn = np.pi * (1 + 5 ** 0.5) * g
home = np.stack([np.cos(turn) * np.sin(phi), np.cos(phi) * 0.8, np.sin(turn) * np.sin(phi)], 1)[np.argsort(place)]; p = home[topic] + rng.normal(0, 0.25, (n, 3)); unit = lambda v: v / np.linalg.norm(v, axis=1, keepdims=True); p = unit(p)
for k in range(1500):
    d = p[:, None] - p[None]; r = (d ** 2).sum(-1) + 1e-4; f = (d / r[..., None] ** 1.5).sum(1) * 0.0022 * 71 / n + (home[topic] - p) * 0.1
    for a, b in links: v = p[b] - p[a]; f[a] += v * 0.012; f[b] -= v * 0.012
    p = unit(p + f * 0.25 * (1 - k / 1800))
near = np.sort(np.linalg.norm(p[:, None] - p[None], axis=-1) + 9 * np.eye(n), 1)[:, 0]; print(n, "papers", len(links), "links, closest pair", round(float(near.min()), 3))
out = dict(fields=[f for f, _ in FIELDS], topics=[dict(name=t, field=next(i for i, (_, some) in enumerate(FIELDS) if k in some), at=[round(float(x), 3) for x in unit(p[topic == k].mean(0, keepdims=True))[0]]) for k, t in enumerate(TOPICS)],
           papers=[dict(id=i, short=SHORT[i], **meta[i], topic=SAY[i][0], say=SAY[i][1], **({"kind": KIND[i]} if i in KIND else {}), at=[round(float(x), 3) for x in p[k]]) for k, i in enumerate(ids)], links=links)
with open("data/map.json", "w", encoding="utf8", newline="\n") as f: json.dump(out, f, ensure_ascii=False, separators=(",", ":")); f.write("\n")
from collections import Counter
# For each working model, the papers that open it, most referred to first.
fans = Counter(b for _, b in links); opens = {}
for k, i in sorted(enumerate(ids), key=lambda e: (-fans[e[0]], meta[e[1]]["year"], e[1])):
    if i in KIND: opens.setdefault(KIND[i], []).append([i, SHORT[i], meta[i]["year"]])
with open("data/kinds.json", "w", encoding="utf8", newline="\n") as f: json.dump({k: dict(n=len(v), top=v[:6]) for k, v in sorted(opens.items())}, f, ensure_ascii=False, separators=(",", ":")); f.write("\n")
print([(meta[ids[b]]["title"][:24], c) for b, c in Counter(b for _, b in links).most_common(14)]); print("unlinked", [ids[i] for i in range(n) if not any(i in l for l in links)])
