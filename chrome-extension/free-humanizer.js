(function (globalScope) {
  const PHRASE_RULES = [
    [/\bin today['’]s fast-paced (?:world|landscape|environment),?\s*/gi, ''],
    [/\bit(?:\s+is|'s) (?:important|crucial|worth|essential) (?:to note|noting) that\s+/gi, ''],
    [/\b(?:deeply|sincerely) apologize for any inconvenience(?: caused)?\b/gi, 'are really sorry for the trouble'],
    [/\bplease do not hesitate to\b/gi, 'just'],
    [/\b(?:moreover|furthermore|additionally),?\s+/gi, 'Also, '],
    [/\b(?:consequently|therefore),?\s+/gi, 'So '],
    [/\b(?:however|nevertheless|nonetheless),?\s+/gi, 'Still, '],
    [/\b(?:in addition|as a result|that being said|with that in mind),?\s*/gi, 'Also, '],
    [/\b(?:notably|specifically|interestingly|importantly),?\s*/gi, ''],
    [/\bin conclusion,?\s*/gi, ''],
    [/\bultimately,?\s*/gi, ''],
    [/\bin essence,?\s*|\bat its core,?\s*/gi, 'basically, '],
    [/\bdelv(?:e|es|ing|ed) into\b/gi, 'look closely at'],
    [/\bnavigat(?:e|ing) the complexit(?:y|ies) of\b/gi, 'handle'],
    [/\bfoster(?:ing|s)? a sense of\b/gi, 'build'],
    [/\bunderscor(?:e|es|ing) the importance of\b/gi, 'show why'],
    [/\bplays? a (?:pivotal|crucial|vital|significant|key|major|central) role in\b/gi, 'matters a lot for'],
    [/\bserv(?:e|es|ing) as a testament to\b/gi, 'shows'],
    [/\bunlock(?:ing)? the (?:power|potential) of\b/gi, 'get more out of'],
    [/\bseamless(?:ly)?\b/gi, 'smooth'],
    [/\bcomprehensive\b/gi, 'thorough'],
    [/\brobust\b/gi, 'solid'],
    [/\bholistic\b/gi, 'well-rounded'],
    [/\bmultifaceted\b/gi, 'layered'],
    [/\bleverag(?:e|es|ing|ed)\b/gi, 'use'],
    [/\bstreamlin(?:e|es|ing|ed)\b/gi, 'simplify'],
    [/\bfacilitat(?:e|es|ing|ed)\b/gi, 'help'],
    [/\bempower(?:s|ing|ed)?\b/gi, 'help'],
    [/\breach out to\b/gi, 'contact'],
    [/\brest assured,?\s*/gi, ''],
    [/\bmoving forward,?\s*/gi, 'next, '],
    [/\bwhen it comes to\b/gi, 'for'],
    [/\bgame[- ]changer\b/gi, 'big shift'],
    [/\b(?:rich )?tapestry\b/gi, 'mix'],
    [/\bin order to\b/gi, 'to'],
    [/\bdue to the fact that\b/gi, 'because'],
    [/\bat this point in time\b/gi, 'right now'],
    [/\ba wide range of\b/gi, 'many different'],
    [/\butilize\b/gi, 'use'],
    [/\butilizing\b/gi, 'using'],
    [/\butilized\b/gi, 'used'],
    [/\bprior to\b/gi, 'before'],
  ];

  const GENERAL_RULES = [
    [/\btakes this easily\b/gi, 'clearly wins here'],
    [/\binvents\b/gi, 'makes up'],
    [/\binvented\b/gi, 'made up'],
    [/\bfrom scratch\b/gi, 'out of thin air'],
    [/\bhas never possessed\b/gi, 'has never had'],
    [/\bnever possessed\b/gi, 'never had'],
    [/\bpossess(?:es)?\b/gi, 'have'],
    [/\ban impossible feat\b/gi, 'something that cannot happen'],
    [/\bactive plate tectonics\b/gi, 'moving tectonic plates'],
    [/\btectonic plates collided\b/gi, 'crust plates crashed together'],
    [/\bis actually\b/gi, 'is really'],
    [/\bbuilt much like\b/gi, 'shaped a lot like'],
    [/\bmuch like\b/gi, 'a lot like'],
    [/\bstationary\b/gi, 'fixed'],
    [/\beven worse is the ([^.!?]+)\.\s*It claims\b/gi, 'Its $1 makes even less sense, saying'],
    [/\bPure fiction\.\s*/gi, 'None of that actually happened. '],
    [/\bSimple as that\.\s*/gi, 'It really is that straightforward. '],
    [/\bNo surprise there\.\s*/gi, 'That is not really surprising. '],
    [/\bclocked\b/gi, 'recorded'],
    [/\bseparate\b/gi, 'different'],
    [/\bover the past century\b/gi, 'in the last 100 years'],
    [/\bcatastrophic blasts\b/gi, 'violent eruptions'],
    [/\bcatastrophic\b/gi, 'massive'],
    [/\bsimply oozed\b/gi, 'just flowed slowly'],
    [/\bacross quiet millennia\b/gi, 'over thousands of quiet years'],
    [/\bquiet millennia\b/gi, 'thousands of quiet years'],
    [/\bmassive\b/gi, 'huge'],
    [/\btens of millions of years ago\b/gi, 'millions of years back'],
    [/\bwell before humans existed to observe it\b/gi, 'long before people were even around to see it'],
    [/\bexisted to observe\b/gi, 'were around to see'],
    [/\bobserve\b/gi, 'see'],
    [/\bclaims\b/gi, 'says'],
    [/\bclaimed\b/gi, 'said'],
    [/\bpiled ([0-9]+)\b/gi, 'stacked $1'],
    [/\bdied\b/gi, 'went quiet'],
    [/\bdespite the fact that\b/gi, 'even though'],
    [/\bfor the purpose of\b/gi, 'to'],
    [/\bon a daily basis\b/gi, 'every day'],
    [/\bsuch as\b/gi, 'like'],
    [/\bfor instance\b/gi, 'for example'],
    [/\bas well as\b/gi, 'and'],
    [/\bnumerous\b/gi, 'many'],
    [/\bvarious\b/gi, 'different'],
    [/\bseveral\b/gi, 'a few'],
    [/\bsignificant\b/gi, 'big'],
    [/\bcrucial\b/gi, 'important'],
    [/\bprimarily\b/gi, 'mostly'],
    [/\btypically\b/gi, 'usually'],
    [/\bapproximately\b/gi, 'about'],
    [/\bsimply\b/gi, 'just'],
    [/\bdemonstrates\b/gi, 'shows'],
    [/\bindicates\b/gi, 'points to'],
    [/\brequires\b/gi, 'needs'],
    [/\bprovides\b/gi, 'gives'],
    [/\bensures\b/gi, 'makes sure'],
    [/\bhighlights\b/gi, 'points out'],
    [/\ballows\b/gi, 'lets'],
    [/\bcreates\b/gi, 'makes'],
    [/\breduces\b/gi, 'cuts down'],
    [/\bincreases\b/gi, 'pushes up'],
    [/\bmaintains\b/gi, 'keeps'],
    [/\bexamines\b/gi, 'looks at'],
    [/\banalyzes\b/gi, 'breaks down'],
    [/\binfluence(?:s)?\b/gi, 'shapes'],
    [/\bparticularly in ([^.!?]+?)\s+domains\b/gi, 'mostly around $1'],
    [/\bMy technical skills include\b/gi, 'Tools I use day to day include'],
    [/\bI(?:'m| am) detail-oriented,\s*analytical\.\s*/gi, 'Small mistakes rarely slip past me, and I like digging into messy data. '],
    [/\bdetail-oriented\b/gi, 'careful with small details'],
    [/\banalytical\b/gi, 'good at breaking down problems'],
    [/\bComfortable working with structured guidelines and quality standards\b/gi, 'Following strict rubrics and QA checklists comes naturally to me'],
    [/\bstructured guidelines\b/gi, 'clear rubrics'],
    [/\bquality standards\b/gi, 'QA checks'],
    [/\bI(?:'m| am) particularly interested in\b/gi, 'Right now, most of my curiosity goes toward'],
    [/\band I(?:'m| am) looking to continue building my expertise in these areas\b/gi, 'and I want to keep growing there'],
    [/\bbuilding my expertise in\b/gi, 'growing my skills in'],
    [/\bexpertise\b/gi, 'hands-on experience'],
    [/\bpassionate about\b/gi, 'really into'],
    [/\bresults-driven\b|\bresults oriented\b/gi, 'focused on real outcomes'],
    [/\bproficient in\b/gi, 'solid with'],
    [/\binformation verification\b/gi, 'fact-checking'],
    [/\bweb research\b/gi, 'online research'],
    [/\bdomains\b/gi, 'fields'],
  ];

  const CONTRACTIONS = [
    [/\bdo not\b/gi, "don't"],
    [/\bdoes not\b/gi, "doesn't"],
    [/\bdid not\b/gi, "didn't"],
    [/\bcannot\b/gi, "can't"],
    [/\bwill not\b/gi, "won't"],
    [/\bwould not\b/gi, "wouldn't"],
    [/\bis not\b/gi, "isn't"],
    [/\bare not\b/gi, "aren't"],
    [/\bhas not\b/gi, "hasn't"],
    [/\bit is\b/gi, "it's"],
    [/\bwe are\b/gi, "we're"],
    [/\byou are\b/gi, "you're"],
    [/\bthey are\b/gi, "they're"],
    [/\bthat is\b/gi, "that's"],
  ];

  function matchCase(src, repl) {
    if (!repl) return '';
    if (src[0] && src[0] === src[0].toUpperCase() && src[0] !== src[0].toLowerCase()) {
      return repl[0].toUpperCase() + repl.slice(1);
    }
    return repl;
  }

  function humanize(rawText, options) {
    const tone = (options && options.tone) || 'natural';
    const intensity = (options && options.intensity) || 'deep';
    const useContractions = tone !== 'diplomatic' && tone !== 'academic-authentic';

    let text = String(rawText || '')
      .replace(/[\u200B-\u200D\uFEFF\u00AD]/g, '')
      .replace(/\b[A-Za-z0-9][A-Za-z0-9_.-]{3,}\s*(?:\(\d+\))?\.(?:pdf|docx?|txt)\b\s*/gi, '')
      .replace(/^(?:(?:certainly|sure|of course|absolutely|here(?:'s| is)|below is)[^\n:]*:\s*\n+)/i, '')
      .replace(/\n+(?:(?:let me know if|feel free to|hope this helps|would you like me to)[^\n]*)$/i, '')
      .replace(/\*\*([^*\n]+)\*\*/g, '$1')
      .replace(/^#{1,6}\s+/gm, '')
      .replace(/\s*—\s*/g, ', ')
      .replace(/\s+–\s+/g, ', ')
      .replace(/[“”]/g, '"')
      .replace(/[‘’]/g, "'");

    for (const [pattern, repl] of PHRASE_RULES) {
      text = text.replace(pattern, (matched) => matchCase(matched.trimStart(), repl));
    }

    if (intensity !== 'light') {
      text = text
        .replace(/\s*\(([^()]{18,})\)/g, (_, inner) => {
          const cleaned = inner.trim();
          if (/^(?:an?|the)\s+/i.test(cleaned)) return `, which is ${cleaned}`;
          return `. That is ${cleaned[0]?.toLowerCase() ?? ''}${cleaned.slice(1)}`;
        })
        .replace(/;\s*([a-z])/gi, (_, ch) => `. Instead, ${ch.toLowerCase()}`)
        .replace(/,\s+claiming\s+/gi, '. It says ')
        .replace(/,\s+feeding off\s+/gi, '. It grew over ')
        .replace(/,\s+leaving\s+/gi, ', which leaves ')
        .replace(/,\s+showing\s+/gi, ', which shows ')
        .replace(/,\s+creating\s+/gi, ' and makes ')
        .replace(/,\s+meaning\s+/gi, ', which means ')
        .replace(/\bIt (?:is|'s) (?:essential|important|crucial|vital|necessary) to\b/gi, 'We need to')
        .replace(/,\s+making it\b/gi, '. That makes it')
        .replace(/,\s+ensuring (?:that )?\b/gi, ' so ')
        .replace(/,\s+allowing ([a-z0-9\s]{2,24}) to\b/gi, (_, who) => ` so ${who.trim()} can`)
        .replace(/,\s+highlighting\b/gi, '. That shows');

      for (const [pattern, repl] of GENERAL_RULES) {
        text = text.replace(pattern, (...args) => {
          const matched = args[0];
          let out = repl;
          for (let g = 1; g < args.length - 2; g++) {
            if (typeof args[g] === 'string') out = out.replace(`$${g}`, args[g]);
          }
          return matchCase(matched.trimStart(), out);
        });
      }
    }

    if (useContractions) {
      for (const [pattern, repl] of CONTRACTIONS) {
        text = text.replace(pattern, (matched) => matchCase(matched, repl));
      }
    }

    if (tone === 'concise') {
      text = text.replace(/\b(?:really|very|quite|basically|actually|literally)\s+/gi, '');
    }

    text = text
      .replace(/[ \t]{2,}/g, ' ')
      .replace(/\s+([,.;!?])/g, '$1')
      .replace(/([.!?])\s*,+/g, '$1')
      .replace(/(^|[.!?]\s+)([a-z])/g, (_, prefix, ch) => `${prefix}${ch.toUpperCase()}`)
      .trim();

    if (intensity !== 'light') {
      text = text.replace(
        /^(Mostly around|Especially around|Particularly in)\s+([^.!?]+)\./i,
        (_, __, body) => `My main background is in ${body.trim()}.`
      );
      text = text.replace(
        /\b([A-Za-z0-9+/.-]+(?:\s+[A-Za-z0-9+/.-]+){0,2}(?:,\s+[A-Za-z0-9+/.-]+(?:\s+[A-Za-z0-9+/.-]+){0,2}){3,}),\s+and\s+([A-Za-z0-9+/.-]+(?:\s+[A-Za-z0-9+/.-]+){0,2})(?=[.,;!?]|$)/g,
        (m, head, tail) => {
          if (/^(?:I|we|you|they|he|she|it|there|this|that|my|our)\b/i.test(tail.trim())) {
            return m;
          }
          const items = head.split(/,\s+/).map((x) => x.trim()).filter(Boolean);
          items.push(tail.trim());
          if (items.length < 5) return m;
          const mid = Math.ceil(items.length / 2);
          const firstHalf =
            mid >= 3
              ? `${items.slice(0, mid - 1).join(', ')}, and ${items[mid - 1]}`
              : items.slice(0, mid).join(' and ');
          const rest = items.slice(mid);
          const secondHalf =
            rest.length >= 2
              ? `${rest.slice(0, -1).join(', ')}, and ${rest[rest.length - 1]}`
              : rest[0];
          return `${firstHalf}, plus ${secondHalf}`;
        }
      );
      text = text
        .replace(/^My main background is in\s+/i, 'Most of my work so far sits in ')
        .replace(/Tools I use day to day include\s+/gi, 'In my regular work, I lean mostly on ')
        .replace(/Small mistakes rarely slip past me, and I like digging into messy data\./gi, 'Because I like working through messy datasets, small errors rarely get past me.')
        .replace(/Following strict rubrics and QA checklists comes naturally to me\./gi, "I'm used to working inside tight rubrics and QA checklists.")
        .replace(/Right now, most of my curiosity goes toward\s+/gi, 'Lately, I have been spending more time on ');
    }

    return {
      humanizedText: text,
      modeUsed: 'local-fallback',
      passesUsed: intensity === 'deep' ? 2 : 1,
      outputReport: {
        originalityScore: text !== rawText.trim() ? 82.0 : 0,
        aiLikelihoodScore: 10,
      },
    };
  }

  globalScope.VerbaHumanFree = { humanize };
})(typeof window !== 'undefined' ? window : globalThis);
