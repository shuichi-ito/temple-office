'use client';

import { formatDateKanji, toKanjiNenkaLabel } from '@/lib/kanji-number';

/**
 * 法要案内ハガキテンプレート（PRD 4.8.2）
 *
 * 通信面・宛名面ともに縦書き（writing-mode: vertical-rl）で表示。
 * 日付・年回は漢数字で表示する。
 *
 * CSS @media print + @page でハガキサイズ（100mm × 148mm）を指定
 */

type PostcardData = {
  // 門徒（宛名面）
  parishionerName: string;
  parishionerAddress: string;
  // 法要情報（通信面）
  deceasedBuddhistName: string;
  nenkaLabel: string; // 例: 3回忌
  scheduledDate: string;
  // 寺院情報
  templeName: string;
  templeAddress: string;
  templePhone: string;
};

type Props = {
  postcards: PostcardData[];
};

/**
 * 文字列中の半角数字（1〜2桁）に text-combine-upright: all を適用し、
 * 縦書き内で横並び表示にする（住所の番地等に使用）
 */
function wrapNumbers(text: string): React.ReactNode[] {
  const parts = text.split(/(\d+)/);
  return parts.map((part, i) => {
    if (/^\d+$/.test(part) && part.length <= 2) {
      return <span key={i} style={{ textCombineUpright: 'all' as const }}>{part}</span>;
    }
    return <span key={i}>{part}</span>;
  });
}

export function PostcardTemplate({ postcards }: Props) {
  return (
    <>
      {/* 印刷用スタイル */}
      <style>{`
        @media print {
          /* 印刷時はハガキ以外を非表示 */
          body * { visibility: hidden; }
          .postcard-print-area, .postcard-print-area * { visibility: visible; }
          .postcard-print-area { position: absolute; left: 0; top: 0; }
          .no-print { display: none !important; }

          @page {
            size: 100mm 148mm;
            margin: 0;
          }

          .postcard-page {
            width: 100mm;
            height: 148mm;
            page-break-after: always;
            margin: 0;
            padding: 8mm;
            box-sizing: border-box;
          }
          .postcard-page:last-child {
            page-break-after: auto;
          }
        }

        /* 画面プレビュー用スタイル */
        @media screen {
          .postcard-page {
            width: 100mm;
            height: 148mm;
            border: 1px solid #ccc;
            margin: 16px auto;
            padding: 8mm;
            box-sizing: border-box;
            background: white;
            box-shadow: 0 2px 8px rgba(0,0,0,0.1);
          }
        }
      `}</style>

      <div className="postcard-print-area">
        {postcards.map((card, i) => {
          const kanjiNenka = toKanjiNenkaLabel(card.nenkaLabel);
          return (
            <div key={i}>
              {/* ===== 通信面（法要案内）===== */}
              <div className="postcard-page" style={{
                fontFamily: 'serif',
                display: 'flex',
                flexDirection: 'column',
              }}>
                {/* ゾーンA: タイトル（横書き） */}
                <div style={{
                  writingMode: 'horizontal-tb' as const,
                  textAlign: 'center',
                  marginBottom: '3mm',
                  flexShrink: 0,
                }}>
                  <p style={{ fontSize: '14pt', fontWeight: 'bold', margin: 0 }}>
                    法要のご案内
                  </p>
                </div>

                {/* ゾーンB: 本文（縦書き） */}
                <div style={{
                  writingMode: 'vertical-rl' as const,
                  flex: 1,
                  fontSize: '10pt',
                  lineHeight: 2,
                  overflow: 'hidden',
                }}>
                  <p style={{ margin: '0 0 2mm' }}>
                    謹啓　時下益々ご清祥のこととお慶び申し上げます
                  </p>
                  <p style={{ margin: '0 0 3mm' }}>
                    さて下記の通り{kanjiNenka}法要を勤めさせていただきますのでご案内申し上げます
                  </p>

                  <p style={{ textAlign: 'center', margin: '3mm 0 2mm' }}>記</p>

                  <div style={{ margin: '0 0 2mm' }}>
                    <p style={{ margin: '0 0 1mm' }}>法名　{card.deceasedBuddhistName}</p>
                    <p style={{ margin: '0 0 1mm' }}>年回　{kanjiNenka}</p>
                    <p style={{ margin: '0 0 1mm' }}>日時　{formatDateKanji(card.scheduledDate)}</p>
                  </div>

                  <p style={{ marginTop: 'auto' }}>合掌</p>
                </div>

                {/* ゾーンC: 寺院情報（横書き、下部） */}
                <div style={{
                  writingMode: 'horizontal-tb' as const,
                  fontSize: '8pt',
                  lineHeight: 1.6,
                  flexShrink: 0,
                  borderTop: '0.5px solid #666',
                  paddingTop: '2mm',
                  marginTop: '2mm',
                }}>
                  <p style={{ margin: 0, fontWeight: 'bold' }}>{card.templeName}</p>
                  {card.templeAddress && <p style={{ margin: 0 }}>{card.templeAddress}</p>}
                  {card.templePhone && <p style={{ margin: 0 }}>TEL: {card.templePhone}</p>}
                </div>
              </div>

              {/* ===== 宛名面 ===== */}
              <div className="postcard-page" style={{
                fontFamily: 'serif',
                writingMode: 'vertical-rl' as const,
                position: 'relative',
              }}>
                {/* 宛先住所（右側） */}
                <div style={{
                  position: 'absolute',
                  top: '18mm',
                  right: '10mm',
                  bottom: '15mm',
                  fontSize: '10pt',
                  lineHeight: 2,
                }}>
                  {wrapNumbers(card.parishionerAddress)}
                </div>

                {/* 宛名（中央） */}
                <div style={{
                  position: 'absolute',
                  top: '20mm',
                  right: '35mm',
                  left: '28mm',
                  textAlign: 'center',
                }}>
                  <p style={{
                    margin: 0,
                    fontSize: '16pt',
                    fontWeight: 'bold',
                    letterSpacing: '0.2em',
                  }}>
                    {card.parishionerName}
                  </p>
                  <p style={{ margin: '3mm 0 0', fontSize: '12pt' }}>様</p>
                </div>

                {/* 差出人（左側） */}
                <div style={{
                  position: 'absolute',
                  top: '35mm',
                  left: '8mm',
                  bottom: '10mm',
                  fontSize: '7.5pt',
                  lineHeight: 1.8,
                }}>
                  <p style={{ margin: 0 }}>{card.templeName}</p>
                  {card.templeAddress && (
                    <p style={{ margin: 0 }}>{wrapNumbers(card.templeAddress)}</p>
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </>
  );
}
