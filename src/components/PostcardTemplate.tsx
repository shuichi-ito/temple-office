'use client';

/**
 * 法要案内ハガキテンプレート（PRD 4.8.2）
 *
 * 宛名面: 門徒の住所・氏名
 * 通信面: 法要案内文・故人法名・年回種別・法要日時・寺院情報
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

function formatDateJP(dateStr: string) {
  const d = new Date(dateStr);
  return d.toLocaleDateString('ja-JP', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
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
        {postcards.map((card, i) => (
          <div key={i}>
            {/* 通信面（法要案内） */}
            <div className="postcard-page" style={{ fontFamily: 'serif' }}>
              <div style={{ textAlign: 'center', marginBottom: '4mm' }}>
                <p style={{ fontSize: '14pt', fontWeight: 'bold', margin: 0 }}>
                  法要のご案内
                </p>
              </div>

              <div style={{ fontSize: '10pt', lineHeight: 1.8 }}>
                <p style={{ margin: '0 0 3mm' }}>
                  謹啓　時下益々ご清祥のこととお慶び申し上げます
                </p>
                <p style={{ margin: '0 0 3mm' }}>
                  さて、左記の通り{card.nenkaLabel}法要を勤めさせていただきますので、ご案内申し上げます
                </p>

                <div style={{
                  margin: '4mm 0',
                  padding: '3mm',
                  borderTop: '1px solid #333',
                  borderBottom: '1px solid #333',
                }}>
                  <table style={{ fontSize: '10pt', width: '100%', borderCollapse: 'collapse' }}>
                    <tbody>
                      <tr>
                        <td style={{ padding: '1mm 0', width: '25mm', verticalAlign: 'top' }}>法名</td>
                        <td style={{ padding: '1mm 0' }}>{card.deceasedBuddhistName}</td>
                      </tr>
                      <tr>
                        <td style={{ padding: '1mm 0', verticalAlign: 'top' }}>年回</td>
                        <td style={{ padding: '1mm 0' }}>{card.nenkaLabel}</td>
                      </tr>
                      <tr>
                        <td style={{ padding: '1mm 0', verticalAlign: 'top' }}>日時</td>
                        <td style={{ padding: '1mm 0' }}>{formatDateJP(card.scheduledDate)}</td>
                      </tr>
                    </tbody>
                  </table>
                </div>

                <p style={{ margin: '3mm 0 0', textAlign: 'right' }}>合掌</p>
              </div>

              <div style={{
                position: 'absolute',
                bottom: '8mm',
                left: '8mm',
                right: '8mm',
                fontSize: '8pt',
                lineHeight: 1.6,
              }}>
                <p style={{ margin: 0, fontWeight: 'bold' }}>{card.templeName}</p>
                {card.templeAddress && <p style={{ margin: 0 }}>{card.templeAddress}</p>}
                {card.templePhone && <p style={{ margin: 0 }}>TEL: {card.templePhone}</p>}
              </div>
            </div>

            {/* 宛名面 */}
            <div className="postcard-page" style={{ fontFamily: 'serif', position: 'relative' }}>
              {/* 宛先住所（右寄り・縦書き風） */}
              <div style={{
                position: 'absolute',
                top: '15mm',
                right: '12mm',
                left: '35mm',
                fontSize: '9pt',
                lineHeight: 1.6,
              }}>
                <p style={{ margin: 0 }}>{card.parishionerAddress}</p>
              </div>

              {/* 宛名（中央やや左） */}
              <div style={{
                position: 'absolute',
                top: '55mm',
                left: '15mm',
                right: '15mm',
                textAlign: 'center',
              }}>
                <p style={{ margin: 0, fontSize: '14pt', fontWeight: 'bold' }}>
                  {card.parishionerName} 様
                </p>
              </div>

              {/* 差出人（左下） */}
              <div style={{
                position: 'absolute',
                bottom: '10mm',
                left: '8mm',
                fontSize: '7pt',
                lineHeight: 1.5,
              }}>
                <p style={{ margin: 0 }}>{card.templeName}</p>
                {card.templeAddress && <p style={{ margin: 0 }}>{card.templeAddress}</p>}
              </div>
            </div>
          </div>
        ))}
      </div>
    </>
  );
}
