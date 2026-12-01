"use client";

import { useEffect, useState } from "react";
import { snapPixelSize } from "../hooks/usePixelSnap";

// Íconos en pixel art de 32x32, hermanos de los de /admin/theme-assets
// (contorno negro de 1 px y luz arriba a la izquierda). Cada PNG pesa unos
// 0,5 KB y va dentro del código: no hace ninguna petición extra.
export type IconProps = { size?: number; className?: string };

function PixelIcon({ src, size = 16, className }: IconProps & { src: string }) {
  const [dpr, setDpr] = useState(1);
  // eslint-disable-next-line react-hooks/set-state-in-effect -- devicePixelRatio solo existe en el navegador
  useEffect(() => setDpr(window.devicePixelRatio || 1), []);
  const snap = snapPixelSize(32, size, dpr);
  return (
    // eslint-disable-next-line @next/next/no-img-element -- data URI de 0,5 KB, el optimizador no aplica
    <img
      src={src}
      alt=""
      aria-hidden="true"
      width={snap.size}
      height={snap.size}
      className={`shrink-0 ${className ?? ""}`}
      style={{ width: snap.size, height: snap.size, imageRendering: snap.rendering, maxWidth: "none" }}
    />
  );
}

const LESSONS =
  "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAACAAAAAgCAYAAABzenr0AAABkElEQVR42mNgGAXDHXBw8v3n4OT7j0ueEZ9GdLEf3z8xEmspjP29sILh2f6jDMoXDmPVz4LLgPcfPmKICwrw/8fnEJjF9x6/Qgj29eF1LAuxljMwMDDAxNEdgtViNHDv8SsGJVmx/+iOZ0EPMlyWI4PbD18yPHv1mcHeVOU/AwMDw+odFxjkpQUJ6oM5AjlKWTg4+f6Lh51gYGBgYLgxS5OkBHbw9B2GV2+/4FXzbP9RDEdYFt9jYGBgYHi5yuI/EyUp/OiZewxnLt6nKJdgTYSTl5/FqSE30hin3MyVpzDE0shxAD5L8IH0cDMMsf9LyHAANcHdj5BErTJQUeA80FFwZyoDg8qhPTj1MNE6CvBZTpcowBc6dIkCQoDmUUC1goiYUMEWBYRCZTQKRh2AkgY27b8JZ/s5qlPVoo17riDxuLA7oGz5PyTeTaINf/L8HcOT5+/wqunYzoU7BP58eo4hUTSTsMXF/twMDAwMDC0rPxLhzI+4HfD7HXmtmo75lEcNI64+AD0Asf2MUUBTAACK2KUCG9QwUAAAAABJRU5ErkJggg==";

/** Libro abierto: lecciones. */
export function LessonsIcon(props: IconProps) {
  return <PixelIcon src={LESSONS} {...props} />;
}

const MODULES =
  "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAACAAAAAgCAMAAABEpIrGAAAAkFBMVEUAAACnef8ICQ4cRplqQcQlWL9TMaMjeW0aX1ZLjf8/t6aQYu46d+YvnIzYwP+D49Ocw/8AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAABFWHdOAAAAMHRSTlMA/////////////////////wAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAADPbTjtAAAAp0lEQVR42pXT2Q6DMAxEUShrwvr/X1vHTusx2EjM6z1SZAma5t0+tMe8720bEsllLtHsEptv5J4N8bOSMDMpIM7LwqDvozyOFXikZABXIlkAXXEl/yz9PC3RnBI/kWhKMK8rg2FAgrnrKkCCGYASzALoCiQmSz8OJJhz5icyTQnmbWMwTUgwz3MFSDADUIJZAF2BxGT96JQ42RI3IwmykjD/yEP2/+4vSZoNPXJlVSYAAAAASUVORK5CYII=";

/** Capas: módulos. */
export function ModulesIcon(props: IconProps) {
  return <PixelIcon src={MODULES} {...props} />;
}

const TROPHY =
  "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAACAAAAAgCAMAAABEpIrGAAAAkFBMVEUAAAAICQ7/2Er1tSrZihT/8rgrX8QdRJT/6IpbkvIfX9AvffBKguYXOHgAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAABxq7RfAAAAMHRSTlMA/////////////////wAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAADWsa+wAAAAt0lEQVR42p2TWw6DMAwEWYf0Ae39r1sna1dJDBHt/CCxw9oKsCwXQWDIH4HegIjkLIWkrAqG+tUDoxkDIZkV5hU/oc2PhGpAL4oJ++YrlLGrC7VnEPReEHZlU3qBBhsoWIPnbYUUoY5oCnxNzhBhw3dFNxL8KLkkhrM0g0LMedqdEF4njzTbBJx8ExROcxqzXDcpBZgUzFe40OACzicYOHw8NcQSvJ49CMKt4/2HcO/4XVjm/+6ED4wvCD5+ybcYAAAAAElFTkSuQmCC";

/** Copa: puestos, rankings y premios. */
export function TrophyIcon(props: IconProps) {
  return <PixelIcon src={TROPHY} {...props} />;
}

const MEDAL =
  "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAACAAAAAgCAYAAABzenr0AAACG0lEQVR42s1WS0sCURT+RqIMK0NK1IqhgkII3LVIaBXRok3hpo30HyIio6VFUIv+gNSqRWAtKsJVMAhthGYlJaKLyB4kTQ97bGw115nRce4dJ/Ks7jlz73zndb9zOeiIvb2rrPft6/OVs+pMi96PNo8k7CUlAEAy4kRwQ8L74x1+ijk8nSyUtT+0t3eV+8KXRD9b4zG1dAEA+JFygBAp13LChn8Wm166VuecWAw6AQDBDQnJiBMdbh9aXYPonT1QpdsoekmI6Jbg3zPA1ftI0QsAALPRG2aAphRKYQVv/hKwlEK8LjBH37zX0EwvBEa9zNFTl4CGamlol5qK68lnSVLp+UJJpfuHvX/ThDTgWidoMsHRgGuBAWAnJmDA10P08QAPAEhnH4ltfjpg6ARzCXZiAgCowAHg4fnD+lugjV4PnO+v6K5uB1nHE6Jh43JmwN1+P45F9f6rmxK2ZipZKL58UJWCiYhkcD1ZOXdU2VJipnEikhuuHrjWibERjyE4VRPmCyVS8+3TL2K/vf9W7StmUmTtC09Y04Taex4eypF1v6et5pnk7oT1s0DZ7euTb1V2OXpWcGoHxgO86qrVckILvn8oWJ8BpchOFDMpU5FTvwnT2QKhVyXJkIZzd1bZlNFHl0ONvQmV001JLlaAm5oFshNjIx5TNW9oHMcTIhXDRZdD1o1jrSPxhGgIzvIi4lhTZjTdWMCbQn4BicNFZj8LdzAAAAAASUVORK5CYII=";

/** Medalla: insignias, títulos y nivel. */
export function MedalIcon(props: IconProps) {
  return <PixelIcon src={MEDAL} {...props} />;
}

const COIN =
  "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAACAAAAAgCAMAAABEpIrGAAAAkFBMVEUAAAD3wzwICQ7JfxL/2VrloyL/32P0tiz/87iKTwbJhRL/7KYAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAB33HeNAAAAMHRSTlMA//////////////8AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAC54CzRAAAAtUlEQVR42q3TQRLDIAhA0ShWknj/+1ZQUQJJZjpl0c37YVobt+2fE2VueK+TebyEuTslL54xen6e54emOuoidm4eQkBdGL8UjusiOs5F1Au0Lyui61SABLn5cRC0zxqABDkvPooEEtSDW70VyQTTqUg2KOuGYoMQyvwO5JeAoIxfwa6DzI+WtkEcxlGOoE1KegEHiI7D/Dvp3B98LXzvBQ4H46NAkLGv9YvTxZl+e7cer96v8wV/TgqKfUO8KQAAAABJRU5ErkJggg==";

/** Moneda con corchetes de código. */
export function CoinIcon(props: IconProps) {
  return <PixelIcon src={COIN} {...props} />;
}

const CROWN =
  "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAACAAAAAgCAYAAABzenr0AAAB3klEQVR42u1Wz0sCURD+ViT2ddhudSkWgg6C0rl/QTt08R50i4g6duiaRyvCIAitSxgdDNZbUdAP8qxgIISmhQmheXC9vQ6x26r71qe79oOak7Iz88188733Bvg3GyYSiYpEot8GTvcO6dNMwFYRrn7B1a0d/X9C9qLfIlx2WHiOxm0zKbR3BgBNtS7wsJCQvQCAuUKGO4aZXyQSjaconV6vcc1UJBItvjTo2d0jt79Zfpf28eDyTXcemz2Ck+q2yt+igQ3lbaAnxzK/SCQqB5NUDia7UqrRr40gHL3iijHL7zY65Y/9KFVUTCmDYWDFLwEA1pQuxzCXLzuuAeUi09s9wCpCJBLN5csAgPFRAgDweWSEIkmmPwvc9kXkhOkFNNW6QIZH9K6cGIWx+3S28DH/xUDLRdSVAWMRRvrNzDiGbtT3NIJemeAF/xEacPM6WlGvnYR0toBQJAmfR+7vOTYTYq9mBs4SoCUDWhGlisoEO08VmeAa6O/UwGbs+ssK6NiI1IYzTzKriXYddDDQPvPbPNHfcWVp6FMjpyctO2E2vKv/fhUmEHvwAQDmJ9P2NKCB1+5vmAtpulrliulbhFaJ2sF5Yiw1sLC6PVDR7YeXWzQgsFbnQRnP+v637B0txwO3zSpJXgAAAABJRU5ErkJggg==";

/** Corona: Pro. */
export function CrownIcon(props: IconProps) {
  return <PixelIcon src={CROWN} {...props} />;
}

const STAR =
  "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAACAAAAAgCAMAAABEpIrGAAAAkFBMVEUAAADqnyL/9skICQ77vzb/5oD/0koAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAADW2t3nAAAAMHRSTlMA////////AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAACSwu89AAAAhElEQVR42s3TQQ6AIAxEUUop9z+yFGgtAiUmLpyd+W+BUUL4eoiHHgn9HskVJ1B6AY44Ae4MtsIDyIsCqD7OTUGu68o0AfkezMIAAEA9mwFae38I0qp9FCTVdCsSrLqIVLbuLFLbpgdM/wfad68pgL+wA9pP0skM7D+0OMR45/B0BV/sAkaKBSfUkqAdAAAAAElFTkSuQmCC";

/** Estrella: recompensas especiales. */
export function StarIcon(props: IconProps) {
  return <PixelIcon src={STAR} {...props} />;
}
