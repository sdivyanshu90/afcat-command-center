# Study resources for AFCAT Command Center

**Product proposal · 12 December 2026**

These are ideas for the next release. Version 5 already has [study guides](../src/guides), practice, answer reviews and recall cards.

## Start with one passage, three skills

A candidate who struggles with comprehension may also miss a linking word in a cloze test. Give them one short text and let them work out **how its sentences fit together, what connects them and what the text actually proves**. Then check the same skill on an unfamiliar text.

Add **Study Library** under **Study resources**, with four subject choices. Let a student enter directly from a guide, a reviewed mistake or a planned study block. Each resource should show its topic, time estimate, a worked example and one next action. Keep it usable without an AI subscription.

### A sample 10-minute English lesson

An original teaching example for this proposal. Show one task at a time so the complete passage cannot reveal the earlier answers.

**1. Put the events in order · 2 minutes**

- A. This difference led the librarian to ask when regular visitors used to arrive.
- B. A library began opening an hour earlier on weekdays.
- C. After the change, morning visits rose while total daily visits stayed the same.

The order is **B, C, A**. “The change” needs the new opening time. “This difference” needs both counts. On a phone, tap sentences in order. Support numbered choices and a keyboard alternative.

**2. Supply the missing link · 2 minutes**

> Morning visits rose. ___, the daily total stayed the same.

Choose *However*, *Similarly*, *For example* or *As a result*. **However** signals the contrast. The totals moved differently. The second sentence gives neither an example nor a consequence of the first.

**3. Find the evidence · 3 minutes**

Reveal the passage in order and add “Several regular visitors said they now came in the morning instead of the afternoon.”

Does the passage establish that the library attracted more first-time visitors? Ask the learner to select the words that support their answer. **No.** Existing visitors changed their schedules. Neither the total number of visits nor those survey responses tell us how many first-time visitors arrived.

**4. Try a new passage · 3 minutes**

Give a short, previously unseen text with a similar contrast. Ask a new inference question without a hint. If the learner overgeneralises, show the sentence that sets the limit and offer a recall card. Mark the original example as guided practice. Only submitted, graded attempts affect accuracy.

## Why this fits the current bank

I queried a fresh database seeded from [the release source](https://github.com/sdivyanshu90/afcat-command-center/tree/ef0e3bb), dated 12 December 2026. These are inventory counts. They do not estimate exam frequency or student performance.

| English practice area | All published MCQs | MCQs in 90 shared passage families |
| --- | ---: | ---: |
| Reading Comprehension | 327 | 324 |
| Cloze Tests | 236 | 234 |
| Sentence Rearrangement | 146 | 144 |
| **Combined** | **709** | **702** |

The [first English pack](../data/expanded-english.mjs) has 36 shared families and the [second](../data/second-english.mjs) has 54 more. I matched the family names across all three topics and checked that the sets do not overlap. A family is a group of related questions. An editor should review the passage, sequence and explanations together before publishing a lesson.

The [selection code](../shared/selection.mjs) currently tracks unseen groups within each subject and topic. For a genuinely fresh reading check, remember the passage across all three topics. Exclude passages the learner has already read, even when the question format changes. When the supply runs out, offer an explicitly labelled repeat.

## What to add next

| Resource | What the learner does | Where to start |
| --- | --- | --- |
| English grammar | Tap the noun that controls the verb, then fix the agreement error. Compare “The box of pencils **is** here” with “The pencils in the box **are** here.” | Error Detection has 771 items in 24 practice groups. The Agreement filter has 120 items across three patterns. One more is tagged Subject–verb agreement. Map both tags to the same lesson. |
| Vocabulary in context | Pick between similar words, explain the choice and use the other word in a new sentence. Save difficult pairs for recall. | Start with *affect* and *effect* in their common verb and noun uses. Link Correct Word Usage, Homonyms, and Synonyms and Antonyms. |
| General Awareness | Compare two institutions by role, appointing authority and term. Hide one column and fill it from memory. | Start with Indian Polity. Link sources per fact and flag date-sensitive facts for review. Offer short timelines for history and labelled maps for geography. |
| Numerical Ability | Reveal a solution one step at a time, then change which value is unknown. | Time and Work has 222 questions in 11 practice groups. Start with two workers taking 6 and 12 days alone. Combine rates to get 4 days together. Next, change the figures. A job takes 6 days together and 10 days for one worker alone. The other worker takes 15 days alone. |
| Reasoning | Predict what moves before revealing the next frame. Explain why the closest distractor fails. | Figure Series has 338 questions in 11 practice groups. Start with rotation versus reflection using original diagrams, text descriptions and step controls. |

## Four resources candidates could use immediately

Link to each publisher and show the source beside its task. Keep the exercise text and official diagrams on the publisher’s site. These links were checked on 12 December 2026.

| Subject | Source and task |
| --- | --- |
| English | [Purdue OWL, Subject and Verb Agreement](https://owl.purdue.edu/owl_exercises/sentence_structure/subject_verb_agreement/subject_verb_agreement_exercise.html) · Before choosing the verb, underline the noun that controls it. Write a sentence that changes only the number of that noun and the verb. |
| General Awareness | [Legislative Department, Constitution of India](https://www.legislative.gov.in/static/uploads/2025/08/b9a933fb88c0a5afba254256bc55a3f0.pdf) · Find Part III and Article 51A. Make two columns for rights and duties and add one example to each with its article number. |
| Numerical Ability | [OpenStax, Intermediate Algebra 2e, section 7.5](https://openstax.org/books/intermediate-algebra-2e/pages/7-5-solve-applications-with-rational-equations) · Go straight to “Solve Work Applications”. Sketch a table with one worker per row and write the fraction of the job completed per hour. |
| Reasoning | [IAF Model Question Paper I, page 18](https://careerairforce.gov.in/sites/default/files/Selection%20Process/AFCAT%20Model%20Question%20Paper-I.pdf#page=18) · For question 76, trace which lines must cross the missing piece. For question 77, name one feature the similar figures share. This is an official model paper. |

## A small pilot and a decision

1. **Curate eight English passages.** Use two as baseline checks, two for teaching, two for immediate practice and two for delayed checks. Rotate comparable texts between learners so passage difficulty is easier to spot. Use stable passage IDs, source labels, versioned explanations and an editorial sign-off. Keep teaching examples separate from the graded bank.
2. **Connect to existing study habits.** Offer the lesson after an eligible mistake and from the English guide. Keep the default 180 minutes for General Awareness intact. Suggest English within an all-subject plan or as an optional session.
3. **Review after a delay.** Bring back the missed skill after one day and again after a week, using a different reserved passage each time. Keep hints and resources out of live mocks. Show them in the submitted review.
4. **Decide whether to expand.** Compare first-try accuracy on unfamiliar passages before and after a lesson. Report student count, attempt count, date range, difficulty and how many returned for the delayed check. Watch for repeat mistakes and learners abandoning a specific step. Treat small samples as preliminary.

If learners can answer the familiar text but still miss the same inference on a fresh one, revise the explanation before adding more passages.
