import { decodeEntities, htmlToBlocks, htmlToPlainText, parseHtml, safeHref } from '../parse';

describe('parseHtml', () => {
  it('builds a tree and keeps only href attributes', () => {
    const nodes = parseHtml(
      '<p class="x" style="color:red" dir="ltr"><a href="https://mypropertyfact.in/city/noida" target="_blank" style="color:blue">Noida</a></p>',
    );
    expect(nodes).toEqual([
      {
        type: 'element',
        tag: 'p',
        attrs: {},
        children: [
          {
            type: 'element',
            tag: 'a',
            attrs: { href: 'https://mypropertyfact.in/city/noida' },
            children: [{ type: 'text', text: 'Noida' }],
          },
        ],
      },
    ]);
  });

  it('drops scripts, styles and iframes with their content', () => {
    const blocks = htmlToBlocks(
      '<p>Safe<script>alert(1)</script><style>p{color:red}</style><iframe src="x">frame</iframe> text</p>',
    );
    expect(blocks).toEqual([{ kind: 'paragraph', inlines: [{ text: 'Safe text' }] }]);
  });

  it('survives broken markup', () => {
    expect(() => parseHtml('<p><strong>open <em>never closed')).not.toThrow();
    expect(htmlToBlocks('</div></p>text<p>a<p>b')).toEqual([
      { kind: 'paragraph', inlines: [{ text: 'text' }] },
      { kind: 'paragraph', inlines: [{ text: 'a' }] },
      { kind: 'paragraph', inlines: [{ text: 'b' }] },
    ]);
    expect(htmlToBlocks('<!-- comment --><p>after</p><!-- unterminated')).toEqual([
      { kind: 'paragraph', inlines: [{ text: 'after' }] },
    ]);
  });

  it('returns nothing for empty input', () => {
    expect(parseHtml(null)).toEqual([]);
    expect(htmlToBlocks('')).toEqual([]);
    expect(htmlToBlocks('<p>&nbsp;</p><p> </p><br>')).toEqual([]);
  });
});

describe('decodeEntities', () => {
  it('decodes the entities found in the API and numeric ones', () => {
    expect(decodeEntities('A&amp;B &quot;x&quot; &nbsp;&#8377;5 &#x20B9; &rsquo;&unknown;')).toBe(
      'A&B "x"  ₹5 ₹ ’&unknown;',
    );
  });
});

describe('htmlToBlocks', () => {
  it('maps CMS paragraphs with spans and inline marks', () => {
    const html =
      '<p dir="ltr" style="line-height:1.38"><span style="font-size:11pt;font-family:Arial">Sector 150 is </span><span style="font-weight:700"><strong>Noida’s</strong></span><span> greenest&nbsp;sector.</span></p>';
    expect(htmlToBlocks(html)).toEqual([
      {
        kind: 'paragraph',
        inlines: [
          { text: 'Sector 150 is ' },
          { text: 'Noida’s', bold: true },
          { text: ' greenest sector.' },
        ],
      },
    ]);
  });

  it('maps headings, lists and line breaks', () => {
    const html =
      '<h2 class="x">Why invest</h2><ul type="disc"><li data-sourcepos="1"><p>Metro<br>access</p></li><li>Expressway</li></ul><ol><li>One</li></ol><h4>Small</h4><h6>Tiny</h6>';
    expect(htmlToBlocks(html)).toEqual([
      { kind: 'heading', level: 2, inlines: [{ text: 'Why invest' }] },
      {
        kind: 'list',
        ordered: false,
        items: [
          [
            {
              kind: 'paragraph',
              inlines: [{ text: 'Metro' }, { lineBreak: true }, { text: 'access' }],
            },
          ],
          [{ kind: 'paragraph', inlines: [{ text: 'Expressway' }] }],
        ],
      },
      { kind: 'list', ordered: true, items: [[{ kind: 'paragraph', inlines: [{ text: 'One' }] }]] },
      { kind: 'heading', level: 4, inlines: [{ text: 'Small' }] },
      { kind: 'heading', level: 4, inlines: [{ text: 'Tiny' }] },
    ]);
  });

  it('maps tables with header rows and pads short rows', () => {
    const html =
      '<table border="1" cellpadding="0"><colgroup><col width="100"></colgroup><thead><tr><th scope="col">Sector</th><th>Price</th></tr></thead><tbody><tr><td valign="top"><p>150</p></td><td>₹1.2 Cr</td></tr><tr><td>75</td></tr><tr><td></td><td> </td></tr></tbody></table>';
    expect(htmlToBlocks(html)).toEqual([
      {
        kind: 'table',
        rows: [
          { header: true, cells: [[{ text: 'Sector' }], [{ text: 'Price' }]] },
          { header: false, cells: [[{ text: '150' }], [{ text: '₹1.2 Cr' }]] },
          { header: false, cells: [[{ text: '75' }], []] },
        ],
      },
    ]);
  });

  it('keeps the text of unknown tags', () => {
    expect(
      htmlToBlocks(
        '<p><font face="x">Old</font> <mark>new</mark> <custom-tag>tag</custom-tag></p>',
      ),
    ).toEqual([{ kind: 'paragraph', inlines: [{ text: 'Old new tag' }] }]);
  });

  it('walks into inline wrappers that contain blocks', () => {
    expect(htmlToBlocks('<span><p>One</p><p>Two</p></span>')).toEqual([
      { kind: 'paragraph', inlines: [{ text: 'One' }] },
      { kind: 'paragraph', inlines: [{ text: 'Two' }] },
    ]);
  });

  it('keeps safe links only', () => {
    const blocks = htmlToBlocks(
      '<p><a href="javascript:alert(1)">bad</a> <a href="/flats-in-noida">rel</a> <a href="tel:+911">call</a> <a>none</a></p>',
    );
    expect(blocks).toEqual([
      {
        kind: 'paragraph',
        inlines: [
          { text: 'bad ' },
          { text: 'rel', href: 'https://www.mypropertyfact.in/flats-in-noida' },
          { text: ' ' },
          { text: 'call', href: 'tel:+911' },
          { text: ' none' },
        ],
      },
    ]);
  });
});

describe('safeHref', () => {
  it.each([
    ['https://mypropertyfact.in/x', 'https://mypropertyfact.in/x'],
    ['  http://example.com ', 'http://example.com'],
    ['mailto:a@b.c', 'mailto:a@b.c'],
    ['/city/noida', 'https://www.mypropertyfact.in/city/noida'],
    ['//evil.com', undefined],
    ['javascript:void(0)', undefined],
    ['data:text/html,x', undefined],
    ['#top', undefined],
    [undefined, undefined],
  ])('%s → %s', (input, expected) => {
    expect(safeHref(input)).toBe(expected);
  });
});

describe('htmlToPlainText', () => {
  it('strips tags, separates blocks and truncates on a word', () => {
    const html =
      '<h2>About</h2><p>Noida&nbsp;is <b>planned</b>.</p><ul><li>Metro</li><li>Parks</li></ul><script>x</script>';
    expect(htmlToPlainText(html)).toBe('About Noida is planned. Metro Parks');
    expect(htmlToPlainText(html, 20)).toBe('About Noida is…');
  });

  it('is cheap on long content', () => {
    const long = '<p>word </p>'.repeat(20_000);
    const start = Date.now();
    expect(htmlToPlainText(long, 200).length).toBeLessThanOrEqual(201);
    expect(Date.now() - start).toBeLessThan(500);
  });
});
