// ログインまもりの問題を作る（ブラウザと node の両方で使う）。
// 中身は、総務省「国民のためのサイバーセキュリティサイト」・国家サイバー統括室「インターネットの安全・安心ハンドブック」・IPA「不正ログイン対策特集ページ」（下の SRC）で確かめたことだけ（2026-11-17 に読んだ。要点は共有フォルダ games/login-research.md）。
// 「SMS の認証コードを人に教えない」「秘密の質問」は読んだ資料に文が無かったので出さない。フィッシングの見分け・アプリの権限・SNS の投稿はほかのゲームの題材なので出さない。
// 1問は、ふだんのアカウントの守り方を2つ比べ、安全なほう（または、危ないほう）を選ぶ。人はすべて架空で、性別を決めない。実在のサービス名は出さない。
// 乱数 R は呼ぶ回数が毎回同じになるように使う（sort の比較の中では引かない）。同じ tag なら、どの端末でも同じ問題になる。
// KINDS・言い回しの並びは最後に足すだけにする（並べ替え・削除をすると過去の日の問題が変わる）。
(function (root) {
  "use strict";
  const LV = ["やさしい", "ふつう", "むずかしい"];

  // 出典（画面の「なぜ」に出す）
  const SRC = {
    pass: ["総務省「推測できる簡単なパスワードを利用しないようにしよう」", "https://www.soumu.go.jp/main_sosiki/cybersecurity/kokumin/security/end_user/general/01/"],
    staff: ["総務省「安全なパスワードの設定・管理」", "https://www.soumu.go.jp/main_sosiki/cybersecurity/kokumin/security/business/staff/06/"],
    soft: ["総務省「サポート切れソフトウェアを利用しないようにしよう」", "https://www.soumu.go.jp/main_sosiki/cybersecurity/kokumin/security/end_user/general/03/"],
    hb5: ["国家サイバー統括室「インターネットの安全・安心ハンドブック」第5章", "https://security-portal.cyber.go.jp/guidance/pdf/handbook/handbook-05.pdf"],
    wifi: ["総務省「無線LAN（Wi-Fi）の安全な利用について」", "https://www.soumu.go.jp/main_sosiki/cybersecurity/wi-fi/"],
    hb4: ["国家サイバー統括室「インターネットの安全・安心ハンドブック」第4章", "https://security-portal.cyber.go.jp/guidance/pdf/handbook/handbook-04.pdf"],
    ipa: ["IPA「不正ログイン対策特集ページ」", "https://www.ipa.go.jp/security/anshin/measures/account_security.html"],
  };

  // 2段目「何のための守り？」の4つの分け方。どの問題も、その種類で決まる
  const GROUPS = {
    tsukuru: { name: "パスワードの作り方", sub: "長く・まぜて・使い回さない" },
    shimau: { name: "パスワードのしまい方", sub: "人の目と手からかくす" },
    kiki: { name: "鍵を足す・機械を守る", sub: "多要素認証・更新・Wi-Fi" },
    kiduku: { name: "おかしいと思ったら", sub: "気づいて、すぐ動く" },
  };

  // part:ri:begin（shared-workflows の template/parts/data/ri.js の写し。ここでは直さない。node scripts/sync-template.mjs で写す）
  const ri = (R, a, b) => a + Math.floor(R() * (b - a + 1));
  // part:ri:end
  const pick = (R, a) => a[ri(R, 0, a.length - 1)];
  // part:shuffle:begin（shared-workflows の template/parts/data/shuffle.js の写し。ここでは直さない。node scripts/sync-template.mjs で写す）
  function shuffle(R, a) { const b = a.slice(); for (let i = b.length - 1; i > 0; i--) { const j = ri(R, 0, i); [b[i], b[j]] = [b[j], b[i]]; } return b; }
  // part:shuffle:end
  // part:pickN:begin（shared-workflows の template/parts/data/pickN.js の写し。ここでは直さない。node scripts/sync-template.mjs で写す）
  function pickN(R, a, n) { return shuffle(R, a).slice(0, n); }
  // part:pickN:end

  // 2つ比べる問題。who：だれの話か、sit：問いの言い方（who を入れる）、good：安全なほう、bad：危ないほう
  // flip が true の種類は、4回に1回「危ないのはどっち？」と逆に聞く（同じ答えをくり返し押すだけにしないため）
  // 2026-12-27 からの問題（日付の今日の5問・上級と、その後に作る練習・とことん）だけ、答えを見抜く偏りをならす（それより前の日・保存した記録の問題は変えない）。
  // ① 答えだけがいちばん長い選び肢を減らす：今ある安全な言い方・危ない言い方の組み合わせのうち、答えが長さで目立たない組から選ぶ（新しい文は足さない）。
  // ② 答えの位置（1番目か2番目か）を、1日の5問・上級3問の中で片よらせない。
  const FRESH = "2026-12-27", FRESH_MS = Date.parse(FRESH + "T00:00:00+09:00"), LEN_P = 0.4;
  const len = (s) => [...String(s)].length;
  const POS5 = [], POS3 = [];
  for (let m = 0; m < 32; m++) { const c = [0, 1, 2, 3, 4].filter((b) => m >> b & 1).length; if (c === 2 || c === 3) POS5.push(m); }
  for (let m = 0; m < 8; m++) { const c = [0, 1, 2].filter((b) => m >> b & 1).length; if (c === 1 || c === 2) POS3.push(m); }
  function ctxOf(tag) { // その問題が、ならした作り方の対象か。pos は答えの位置（0：1番目・1：2番目）。日付の問題だけ決まる
    const t = String(tag), m = /\|(\d{4}-\d{2}-\d{2}):([dh])(\d+)$/.exec(t);
    if (m) {
      if (m[1] < FRESH) return null;
      const dh = m[2], i = +m[3], masks = dh === "d" ? POS5 : POS3, mask = masks[seedOf("pos:" + dh + m[1]) % masks.length];
      return { fresh: true, pos: mask >> i & 1 };
    }
    const r = /\|([0-9a-z]{8})[0-9a-z]{6}:/.exec(t); // 練習・とことんの種（作った時刻）
    return r && parseInt(r[1], 36) >= FRESH_MS ? { fresh: true, pos: null } : null;
  }
  function cmp(who, sit, good0, bad0, { flip = true, xbad = [] } = {}) {
    return (R, ctx) => {
      const good = good0, bad = ctx && ctx.fresh ? bad0.concat(xbad) : bad0; // xbad：ならした作り方でだけ足す、同じ危ない行いの長めの言い方
      let wi = ri(R, 0, who.length - 1), si = ri(R, 0, sit.length - 1), gi = ri(R, 0, good.length - 1), bi = ri(R, 0, bad0.length - 1);
      const rev = flip && R() < 0.25;
      let r1 = 0, r2 = 0, r3 = 0;
      if (ctx && ctx.fresh) { r1 = R(); r2 = R(); r3 = R(); } // 引く回数はいつも同じ
      const stand = (a, c) => len(rev ? bad[c] : good[a]) > len(rev ? good[a] : bad[c]); // 答えだけがいちばん長いか
      if (ctx && ctx.fresh) { // 答えだけがいちばん長い組と、そうでない組を、LEN_P : 1-LEN_P で選ぶ（どちらかだけだと、長いほうがまちがい、という手がかりになる）
        const want = r1 < LEN_P, ok = [];
        for (let a = 0; a < good.length; a++) for (let c = 0; c < bad.length; c++) if (stand(a, c) === want) ok.push([a, c]);
        if (ok.length) [gi, bi] = ok[Math.floor(r2 * ok.length)];
      }
      const g = good[gi], b = bad[bi], ans = rev ? b : g, other = rev ? g : b;
      const q = sit[si](who[wi]) + (rev ? "　危ないのはどっち？" : "　安全なのはどっち？");
      const opts = ctx && ctx.fresh ? ((ctx.pos == null ? r3 < 0.5 : ctx.pos === 0) ? [ans, other] : [other, ans]) : shuffle(R, [g, b]);
      return { type: "act", media: who[wi], q, opts, ans, rev, v: `${wi}:${si}:${gi}:${bi}:${rev ? 1 : 0}` };
    };
  }
  const T = (s) => (w) => s.replace("＠", w); // 「＠」を、だれの話かに置きかえる
  const ALL = ["中学生", "高校生", "大学生", "会社員", "店で働く人", "60代の人", "70代の人"];

  const KINDS = [
    // ---- やさしい ----
    { id: "nagasa", lv: 0, grp: "tsukuru", name: "パスワードの長さ", src: ["pass", "ipa"],
      look: "短いパスワードは、総当たりで早く見つかります。",
      key: "資料の言葉は「最低でも10文字以上」です。",
      why: "パスワードは、できるだけ長く、複雑にします。総務省のページは、10文字以上で、数字・記号・大文字・小文字をまぜるのが好ましいとしています。",
      make: cmp(ALL, [T("＠が新しいアカウントを作る。パスワードは？"), T("＠がパスワードを決めるところ。"), T("＠が会員登録をしている。")],
        ["16文字の、でたらめな英数字と記号にする", "10文字以上で、大文字・小文字・数字・記号をまぜる", "長くて、意味のない文字の並びにする"],
        ["4けたの数字だけにする", "6文字の小文字だけにする", "3文字のアルファベットにする"], { xbad: ["4けたの数字だけの、短いパスワードにして使う", "6文字の小文字だけで、数字や記号をまぜずに作る", "3文字のアルファベットだけの、短い並びにして使う"] }) },
    { id: "suisoku", lv: 0, grp: "tsukuru", name: "見当がつく言葉", src: ["pass"],
      look: "その人を知っている人なら、当てられるかもしれません。",
      key: "資料は、名前・電話番号・生年月日を使わないようにと。",
      why: "名前・電話番号・生年月日は、ほかの人にも見当がつきます。自分と関係のない、長い文字の並びにします。",
      make: cmp(ALL, [T("＠がパスワードを考えている。"), T("＠が覚えやすいパスワードにしたい。"), T("＠のパスワードの決め方。")],
        ["自分と関係のない、長いでたらめな文字にする", "名前や誕生日を入れず、長い文字の並びにする"],
        ["自分の誕生日の数字にする", "自分の名前のローマ字にする", "電話番号の数字にする", "名前と生まれた年をつなげる"], { xbad: ["自分の誕生日の数字を、そのままパスワードにして使う", "自分の名前のローマ字を、そのままパスワードにして使う", "電話番号の数字を、そのままパスワードにして使う"] }) },
    { id: "mawashi", lv: 0, grp: "tsukuru", name: "使い回し", src: ["pass", "ipa"],
      look: "1つのサービスからパスワードがもれたら、どうなるでしょう。",
      key: "資料の言葉は「複数のサービスで使い回さない」です。",
      why: "同じパスワードを使い回すと、1つのサービスからもれたとき、ほかのサービスにも入られてしまいます。サービスごとに別のパスワードにします。",
      make: cmp(ALL, [T("＠は、いくつものサービスを使っている。"), T("＠が、新しいサービスに登録する。"), T("＠のパスワードの使い方。")],
        ["サービスごとに、別のパスワードにする", "新しいサービスには、新しいパスワードを作る"],
        ["全部のサービスで、同じパスワードにする", "メールと買い物とゲームで、同じパスワードを使う", "前のサービスと同じパスワードを、そのまま使う"]) },
    { id: "haru", lv: 0, grp: "shimau", name: "メモのおき場所", src: ["pass"],
      look: "メモを見るのは、自分だけとはかぎりません。",
      key: "資料は、メモは鍵のかかる所にしまい、画面に貼らないようにと。",
      why: "パスワードをメモしたときは、鍵のかかる引き出しなど、人の目にふれない所にしまいます。画面のまわりに貼ると、だれでも見られます。",
      make: cmp(ALL, [T("＠がパスワードを紙にメモした。"), T("＠はパスワードを忘れやすい。メモは？"), T("＠の机の上。")],
        ["メモは、鍵のかかる引き出しにしまう", "メモは、人の目にふれない所に鍵をかけてしまう"],
        ["メモを、画面のふちに付せんで貼る", "メモを、机の上に出しておく", "メモを、キーボードの横に貼る"], { xbad: ["メモを、人の通る所のかべに、見えるように貼る", "メモを、パソコンの横のかべに、大きな字で書いて貼る", "メモを、共用の机の上のだれでも見える所に出しておく"] }) },
    { id: "koshin", lv: 0, grp: "kiki", name: "更新の知らせ", src: ["soft", "hb4"],
      look: "更新には、見つかった弱い所の直しが入っています。",
      key: "資料の言葉は「通知が表示されたら、速やかに更新しましょう」です。",
      why: "OS やアプリの更新は、見つかった弱い所を直します。知らせが出たら早めに更新し、自動更新があればオンにします。",
      make: cmp(ALL, [T("＠のスマホに「更新があります」と出た。"), T("＠のパソコンの更新の設定。"), T("＠のアプリに更新の知らせが来た。")],
        ["知らせが出たら、早めに更新する", "自動更新をオンにしておく"],
        ["更新の知らせを、ずっと後回しにする", "自動更新を切って、更新しない", "知らせを消して、そのまま使い続ける"]) },
    // ---- ふつう ----
    { id: "jisho", lv: 1, grp: "tsukuru", name: "よくある言葉と並び", src: ["pass"],
      look: "多くの人が使う言葉や並びは、最初にためされます。",
      key: "資料は「password」「123456」などをさけるようにと。",
      why: "辞書にある1語や、数字の並び・キーボードの並び・同じ文字のくり返しは、当てられやすいパスワードです。長い、でたらめな並びにします。",
      make: cmp(ALL, [T("＠が、かんたんに打てるパスワードにしたい。"), T("＠のパスワードの候補。"), T("＠がパスワードを決める。")],
        ["長くて、意味のない文字の並びにする", "10文字以上で、記号や数字もまぜたでたらめな並びにする"],
        ["「password」にする", "「123456」にする", "「qwerty」にする", "「aaaaaa」にする"], { xbad: ["よく見る言葉の「password」を、パスワードにして使う", "数字が順に並んだ「123456」を、パスワードにして使う", "キーボードの並びの「qwerty」を、パスワードにして使う", "同じ文字をくり返した「aaaaaa」を、パスワードにして使う"] }) },
    { id: "idonaji", lv: 1, grp: "tsukuru", name: "ID と同じ", src: ["pass"],
      look: "ID は、ほかの人にも見えることがあります。",
      key: "資料は、ID と同じ文字の並びを使わないようにと。",
      why: "ログイン ID と同じ文字をパスワードにすると、ID を知った人にすぐ当てられます。ID とはまったくちがう、長いパスワードにします。",
      make: cmp(ALL, [T("＠のログイン ID は名前のローマ字。パスワードは？"), T("＠が ID とパスワードを決める。")],
        ["ID とはまったくちがう、長い文字にする", "ID と関係のない、でたらめな並びにする"],
        ["ID と同じ文字を、そのまま使う", "ID と同じ文字を、パスワードにも入れる"]) },
    { id: "oboe", lv: 1, grp: "tsukuru", name: "覚えやすくする工夫", src: ["pass"],
      look: "1つの言葉だけでは、辞書でためされます。",
      key: "資料は、関係のない英単語をつなげ、数字をはさむ方法を挙げます。",
      why: "覚える必要があるときは、関係のない英単語をいくつかつなげ、間に数字をはさむと、長くて当てにくいパスワードになります。1語だけにはしません。",
      make: cmp(ALL, [T("＠は、パスワードを頭で覚えたい。"), T("＠が、覚えられて強いパスワードを考える。")],
        ["関係のない英単語をいくつかつなげ、間に数字をはさむ", "意味のつながらない単語を3つ以上つなげ、数字もはさむ"],
        ["英単語を1つだけにする", "辞書にある言葉1つだけにする"], { xbad: ["覚えやすい辞書の英単語を、1つだけそのまま使う", "好きな辞書の英単語を1つだけ選び、数字も記号もまぜずに使う"] }) },
    { id: "kanri", lv: 1, grp: "shimau", name: "管理ツール", src: ["pass"],
      look: "管理ツールの中身を守るのは、ツールの鍵と端末のロックです。",
      key: "資料は、ツールの鍵を強くし、端末のロックで守るようにと。",
      why: "パスワード管理ツールを使えば、覚えなくても長いパスワードにできます。ツールを開く鍵は十分に強くし、端末には画面ロックをかけます。",
      make: cmp(ALL, [T("＠がパスワード管理ツールを使い始める。"), T("＠はパスワードが多くて覚えきれない。")],
        ["管理ツールを開く鍵を長く強くし、端末に画面ロックをかける", "管理ツールに長いパスワードを入れ、端末にロックをかける"],
        ["管理ツールを開く鍵を「1234」にする", "端末に画面ロックをかけずに、管理ツールを使う"], { xbad: ["管理ツールを開く鍵を「1234」にして、端末にも画面ロックをかけない", "端末に画面ロックをかけずに、管理ツールにすべてのパスワードを入れる"] }) },
    { id: "mfa", lv: 1, grp: "kiki", name: "多要素認証", src: ["pass", "ipa"],
      look: "パスワードがもれても、もう1つの確認があれば？",
      key: "資料は、2つ以上を組み合わせる多要素認証をすすめています。",
      why: "多要素認証をオンにすると、パスワードを知られても、もう1つの確認（持っているもの・本人の体）が無いとログインできません。",
      make: cmp(ALL, [T("＠のアカウントの設定画面。"), T("＠が「2つ目の確認をオンにしますか？」と聞かれた。"), T("＠のログインの設定。")],
        ["パスワードに加えて、多要素認証をオンにする", "2つ目の確認（多要素認証）を設定する"],
        ["パスワードだけでログインできるままにする", "2つ目の確認は面倒なので、オフにする"]) },
    { id: "wifi", lv: 1, grp: "kiki", name: "外の無料 Wi-Fi", src: ["hb5"],
      look: "暗号化なしの通信は、のぞかれるかもしれません。",
      key: "資料は、暗号化なしの公衆無線 LAN は基本使わないようにと。",
      why: "暗号化なしの無料 Wi-Fi は使わないのが基本です。大事な入力は、スマホの回線や、テザリングでします。",
      make: cmp(["大学生", "会社員", "高校生", "60代の人"], [T("＠が駅のカフェにいる。"), T("＠が出かけ先で、ネットにつなぎたい。"), T("＠が旅行先のロビーにいる。")],
        ["大事な入力は、スマホの回線（テザリング）でする", "暗号化なしの Wi-Fi にはつながない"],
        ["暗号化なしの無料 Wi-Fi で、ネットバンクにログインする", "鍵マークのない無料 Wi-Fi で、パスワードを入れる"]) },
    { id: "ryushutsu", lv: 1, grp: "kiduku", name: "もれた知らせ", src: ["hb5", "pass"],
      look: "もれた ID とパスワードは、悪用されやすいものです。",
      key: "資料の言葉は「流出時は速やかに変更する」です。",
      why: "もれたことが分かったら、すぐにパスワードを変えます。同じパスワードを使っているほかのサービスも変えます。もれていなければ、定期的に変える必要はありません。",
      make: cmp(ALL, [T("＠のサービスから「パスワードがもれた」と発表があった。"), T("＠に、パスワードがもれたという公式の知らせが来た。")],
        ["すぐにパスワードを変える", "すぐに変え、同じパスワードのほかのサービスも変える"],
        ["そのまま使い続ける", "しばらく様子を見て、変えない"], { xbad: ["お知らせは読んだが、パスワードはそのまま使い続ける", "ほかのサービスのパスワードも、そのまま変えないでおく"] }) },
    // ---- むずかしい ----
    { id: "browser", lv: 2, grp: "shimau", name: "ブラウザに保存", src: ["hb5"],
      look: "席を立ったすきに、だれかが使うかもしれません。",
      key: "資料の見出しは「ウェブブラウザにはパスワードを保存しない」です。",
      why: "ブラウザに保存したパスワードは、席を立ったすきに使われたり、パソコンに入られたときにまとめて盗まれたりするおそれがあります。",
      make: cmp(ALL, [T("＠のブラウザに「パスワードを保存しますか？」と出た。"), T("＠がログインしたあと。")],
        ["ブラウザには、パスワードを保存しない", "「保存しない」を選ぶ"],
        ["いつも「保存する」を押す", "全部のパスワードを、ブラウザに保存しておく"]) },
    { id: "riseki", lv: 2, grp: "shimau", name: "席を立つとき", src: ["staff"],
      look: "ログインしたままの画面は、だれでもさわれます。",
      key: "資料は、席をはなれるときはログアウトするようにと。",
      why: "席を立つときは、ログアウトするか画面をロックし、パスワードを入れないと使えないようにします。",
      make: cmp(["大学生", "会社員", "高校生", "70代の人"], [T("図書館のパソコンを使った＠が帰る。"), T("＠が、パソコンの前から少し席を立つ。"), T("共用のパソコンを使い終えた＠。")],
        ["ログアウトしてから、席を立つ", "画面をロックしてから、はなれる"],
        ["ログインしたまま、席をはなれる", "画面を開いたまま、帰る"]) },
    { id: "hoshiki", lv: 2, grp: "kiki", name: "2つ目の確認の選び方", src: ["hb5"],
      look: "SMS で届くコードは、電話番号を乗っ取られると破られた例があります。",
      key: "選べるなら、トークン・セキュリティキー・生体認証がすすめです。",
      why: "選べるなら、認証アプリ・セキュリティキー・生体認証のほうが強いとされます。SMS やメールのコードは、すすめにくい方式です。",
      make: cmp(ALL, [T("＠が、2つ目の確認の方式を選べる。"), T("＠の多要素認証の設定画面。")],
        ["認証アプリ（トークン）を選ぶ", "セキュリティキーを選ぶ", "生体認証を選ぶ"],
        ["選べるのに、SMS のコードだけにする", "選べるのに、メールのコードだけにする"]) },
    { id: "router", lv: 2, grp: "kiki", name: "家の Wi-Fi ルーター", src: ["wifi", "hb5"],
      look: "家の Wi-Fi も、暗号化と更新で守ります。",
      key: "資料は、方式は「WPA2またはWPA3」、ファームウェアは最新にと。",
      why: "家の Wi-Fi ルーターは、暗号化の方式を WPA2 か WPA3 にし、ファームウェアを最新にします。自動更新があればオンにします。",
      make: cmp(ALL, [T("＠が家に Wi-Fi ルーターをおいた。"), T("＠の家の Wi-Fi の設定画面。")],
        ["暗号化を WPA3 にし、自動更新をオンにする", "暗号化を WPA2 か WPA3 にし、ファームウェアを最新にする"],
        ["暗号化なしにして、だれでもつなげるようにする", "ファームウェアの更新を、一度もしない"], { xbad: ["暗号化なしにして、パスワードも決めずにだれでもつなげるようにする", "ファームウェアの更新を、買ってから一度もしないでそのまま使う", "暗号化なしの設定のままにして、ファームウェアの更新もしない"] }) },
    { id: "rireki", lv: 2, grp: "kiduku", name: "知らないログイン", src: ["hb4", "hb5"],
      look: "知らないログインは、乗っ取りのしるしかもしれません。",
      key: "資料は、知らないログイン通知を攻撃のしるしに挙げています。",
      why: "知らないログインの知らせや履歴は、乗っ取りのしるしです。履歴を確かめ、すぐパスワードを変えます。",
      make: cmp(ALL, [T("＠に、覚えのない「新しい端末からログイン」の知らせ。"), T("＠のログイン履歴に、知らない場所からのログインがある。")],
        ["ログイン履歴を確かめ、すぐパスワードを変える", "公式アプリで履歴を見て、パスワードを変える"],
        ["覚えはないが、気にせずそのままにする", "知らせを消して、忘れる"], { xbad: ["覚えのないログインの知らせだが、気にせずそのままにしておく", "知らない場所からのログインを見ても、そのままにして使う", "知らせを消して、そのまま何もせずにふだんどおり使い続ける"] }) },
    { id: "nottori", lv: 2, grp: "kiduku", name: "パスワードを変えられた", src: ["hb4", "hb5"],
      look: "パスワードを変えられたら、自分では戻せません。",
      key: "資料は、サービス側に連絡して取り戻してもらうようにと。",
      why: "パスワードを変えられてログインできなくなったら、自分では戻せません。サービスの窓口に連絡して、アカウントを取り戻してもらいます。",
      make: cmp(ALL, [T("＠のパスワードが、だれかに変えられたらしい。"), T("＠のアカウントが乗っ取られたようだ。")],
        ["サービスの窓口に連絡して、取り戻してもらう", "公式のお問い合わせから、乗っ取りを知らせる"],
        ["だれにも言わず、そのまま放っておく", "あきらめて、何もしない"], { xbad: ["だれにも言わず、取り戻す手続きもせずに放っておく", "サービスには連絡せず、取り戻す方法も調べずに何もしない"] }) },
    { id: "renkei", lv: 2, grp: "kiduku", name: "知らないアプリ連携", src: ["hb4"],
      look: "知らない連携は、アカウントを使われる入り口になります。",
      key: "資料は、知らない・いらない連携は解除するようにと。",
      why: "アカウントにつながった知らないアプリやサービスの連携は、解除します。いらなくなった連携も同じです。",
      make: cmp(ALL, [T("＠のアカウントの設定に、知らないアプリの連携がある。"), T("＠が連携の一覧を見たら、覚えのないものがあった。")],
        ["覚えのない連携を、解除する", "知らない連携は外し、パスワードも変える"],
        ["覚えはないが、そのままにしておく", "よく分からないので、さわらない"]) },
    { id: "support", lv: 2, grp: "kiki", name: "サポートの終わった OS", src: ["soft"],
      look: "サポートが終わると、弱い所が見つかっても直りません。",
      key: "資料は、サポート切れのソフトは弱い所が直らないと。",
      why: "サポートが終わった OS やソフトは、弱い所が見つかっても直りません。サポートが続いているものに替えます。",
      make: cmp(ALL, [T("＠のパソコンの OS のサポートが終わった。"), T("＠の古いソフトに「サポート終了」と出た。")],
        ["サポートが続いている OS に替える", "サポートのある新しい版に替える"],
        ["サポートが終わったまま、使い続ける", "まだ動くので、そのまま使う"], { xbad: ["サポートが終わった知らせを見ても、そのまま使い続ける"] }) },
  ];
  const BY = Object.fromEntries(KINDS.map((k) => [k.id, k]));
  const kindsOf = (lv) => KINDS.filter((k) => k.lv === lv).map((k) => k.id);

  // part:seedOf:begin（shared-workflows の template/parts/data/seedOf.js の写し。ここでは直さない。node scripts/sync-template.mjs で写す）
  function seedOf(str) { let h = 2166136261; for (const ch of String(str)) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; }
  // part:seedOf:end
  // part:rng:begin（shared-workflows の template/parts/data/rng.js の写し。ここでは直さない。node scripts/sync-template.mjs で写す）
  function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
  // part:rng:end

  // 1問を作る。tag は「種類|種」（例 "nagasa|2026-11-17:d0"）。同じ tag ならいつも同じ問題
  function make(tag) {
    const [kind] = String(tag).split("|"), k = Object.prototype.hasOwnProperty.call(BY, kind) ? BY[kind] : null;  // 継承の名前（toString など）を種類にしない（login-mamori#1 の CodeRabbit）
    if (!k) return null;
    const p = k.make(rng(seedOf(tag)), ctxOf(tag));
    return { tag, kind, lv: k.lv, name: k.name, look: k.look, key: k.key, why: k.why, grp: k.grp, src: k.src.map((s) => SRC[s]), ...p };
  }
  // 同じ問題かを見分ける鍵（種類・言い方・選び肢の組）
  const keyOf = (P) => `${P.kind}:${P.v}:${P.opts.slice().sort().join("/")}`;

  // 今日の5問（やさしい2・ふつう2・むずかしい1）。種類は重ねない
  function dailyTags(date) {
    const R = rng(seedOf("day:" + date)), e = pickN(R, kindsOf(0), 2), n = pickN(R, kindsOf(1), 2), h = pickN(R, kindsOf(2), 1);
    return [...e, ...n, ...h].map((id, i) => `${id}|${date}:d${i}`);
  }
  // 上級の3問（むずかしいだけ・今日の5問のむずかしいとは別の種類）
  function hardOld(date) {
    const dh = dailyTags(date)[4].split("|")[0], R = rng(seedOf("hard:" + date)), h = pickN(R, kindsOf(2).filter((x) => x !== dh), 3);
    return h.map((id, i) => `${id}|${date}:h${i}`);
  }
  // 2026-12-24 からの上級は、前の日の上級に出た種類を出さず、前の2日に出ていない種類を先に選ぶ（それより前の日は変えない）。
  // むずかしいの種類は8つで、前のやり方では上級の37%が前の日の上級と同じ種類だった（2026-12-22 磨く回）。
  const NEW_HARD = "2026-12-24", hmemo = {};
  const dayAdd = (date, n) => new Date(Date.parse(date + "T00:00:00Z") + n * 864e5).toISOString().slice(0, 10);
  function hardTags(date) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(String(date)) || isNaN(Date.parse(date)) || date < NEW_HARD) return hardOld(date);
    if (hmemo[date]) return hmemo[date].slice();
    let d = NEW_HARD; while (hmemo[d] && d < date) d = dayAdd(d, 1); // 覚えている日の次から、1日ずつ作る（前の日を呼び返さない）
    for (; d <= date; d = dayAdd(d, 1)) {
      const kOf = (x) => (x < NEW_HARD ? hardOld(x) : hmemo[x]).map((t) => t.split("|")[0]);
      const y1 = new Set(kOf(dayAdd(d, -1))), y2 = new Set(kOf(dayAdd(d, -2)));
      const dh = dailyTags(d)[4].split("|")[0], R = rng(seedOf("hard:" + d));
      const pool = shuffle(R, kindsOf(2).filter((x) => x !== dh && !y1.has(x))); // 8種類−今日の1−前の日の3 で、いつも4つ以上残る
      const h = [...pool.filter((x) => !y2.has(x)), ...pool.filter((x) => y2.has(x))].slice(0, 3);
      hmemo[d] = h.map((id, i) => `${id}|${d}:h${i}`);
    }
    return hmemo[date].slice();
  }

  const LGM = { KINDS, BY, GROUPS, LV, SRC, FRESH, kindsOf, seedOf, rng, make, keyOf, dailyTags, hardTags, pickN };
  if (typeof module !== "undefined" && module.exports) module.exports = LGM; else root.LGM = LGM;
})(typeof self !== "undefined" ? self : this);
