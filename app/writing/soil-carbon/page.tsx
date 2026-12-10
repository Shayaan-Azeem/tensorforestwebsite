import { Article, Figure, H2, H3, List, Numbers, P, Pair } from '@/components/article/article'
import { ImportanceFigure, LeaderboardFigure, MapFigure, SamplesFigure, ScatterFigure, TileWallFigure } from '@/components/article/figures'
import { AblationChart, CarbonByLatitude, DepthFigure } from "@/components/article/charts"

export const metadata = {
  title: 'Predicting peatland carbon from space | TensorForest',
  description: 'Terraformer: a 5.2M parameter U-Net and transformer trained on Landsat 8 and elevation across 2,791 Canadian peatland sites, validated on held out 3 degree spatial blocks.',
  openGraph: {
    title: 'Predicting peatland carbon from space | TensorForest',
    description: 'Terraformer: a 5.2M parameter U-Net and transformer trained on Landsat 8 and elevation across 2,791 Canadian peatland sites, validated on held out 3 degree spatial blocks.',
    images: ['/writing/soil.jpg'],
  },
}

export default function Page() {
  return (
    <Article
      chapter="Part 04 of 04"
      title="Predicting peatland carbon from space"
      subtitle="Terraformer · 2,791 sites across Canada"
      team={['Shayaan Azeem', 'Rohanth Marem', 'Arnnav Kudale']}
      lead={<TileWallFigure />}
      overview={
        <>
          Peatlands lock away massive amounts of carbon underground, where satellites can’t see directly. We built a model called Terraformer to predict soil carbon at two depths across Canada from Landsat imagery and terrain, and only tested it on regions it had never seen. Here’s what worked, what surprised us, and the bugs we ran into along the way.
        </>
      }
      findings={[
        ['2,791', '16 km peatland sites across Canada'],
        ['0.62', 'Ensemble pixel R² (0 to 100 cm)'],
        ['0.70', 'Ensemble tile mean R²'],
        ['0.88', 'Out of fold Spearman correlation'],
      ]}
      prev={{ href: '/writing/fire', title: 'From fuel map to fire model' }}
    >
      <P>
        Our drone measures trees above the surface. In peatlands, most of the carbon is underground. We wanted to see how well a model can estimate those below-ground stocks across the whole country using public satellite imagery and elevation data.
      </P>

      <H2>Building the peatland atlas</H2>
      <P>
        We laid a 25 km grid over a Canadian peatland map, which produced 5,589 candidate points split across 70 strata, and kept roughly half of each stratum: 2,791 sites in total. Every site is a 16 km square (64 × 64 pixels at ~250 m per pixel) with target soil-carbon stocks at two depths: 0–30 cm and 0–100 cm.
      </P>
      <Numbers items={[['2,791', 'peatland sites, 16 km square each'], ['10.1M', 'land pixels total'], ['65%', 'of top-metre carbon sits below 30 cm'], ['2.6×', 'median ratio of 0–100 cm to 0–30 cm']]} />
      <P>
        Right away, the numbers show how much sits below the surface. Across all 2,791 sites, 65% of the carbon in the top metre lies deeper than 30 cm (the exact median 0–100 to 0–30 cm ratio is 2.62). The densest regions are northern Manitoba near 53°N (median 59 kg C/m²) and the lower Mackenzie valley near 66–67°N (median 88 kg C/m²).
      </P>
      <Figure n={1} wide caption="All 2,791 sites coloured by carbon on a log scale. Switch between the two target depths and Terraformer’s out-of-fold predictions. Hover any dot to compare.">
        <MapFigure />
      </Figure>
      <Figure n={2} caption="Shallow against deep carbon for every site. Every dot sits above the 1:1 line, most of them well above it.">
        <DepthFigure />
      </Figure>
      <Figure n={3} caption="Top-metre carbon by latitude. The two peaks in the text are the bumps in the median line.">
        <CarbonByLatitude />
      </Figure>
      <H3>What the labels actually are</H3>
      <P>
        Important caveat: our labels come from a 2016 national modelled soil-carbon map, not from physical soil cores. That means Terraformer is learning to reproduce an existing modelled map, not lab-measured ground truth. Units aren’t explicitly stated in the source files, so we treat them as kg C/m². Water is stored as zero and excluded from averages (six tiles are 100% water).
      </P>

      <H2>Satellite and terrain inputs</H2>
      <P>
        We originally planned to pull Landsat 8 scenes through Google Earth Engine, but Earth Engine wasn’t available to us, so we switched to Microsoft’s Planetary Computer instead.
      </P>
      <P>
        For each site we grabbed up to four of the least-cloudy Landsat 8 C2 L2 summer scenes (mid-June to mid-September, 2015–2018), masked out clouds, shadow, and snow, and took the per-pixel median. Of the 2,791 sites, 2,784 got all four scenes and 84% of pixels came out clear.
      </P>
      <P>
        Stacking everything gives 19 input channels: seven Landsat reflectance bands, four spectral indices (NDVI, NDWI, NDMI, NBR), surface temperature, Copernicus 30 m elevation, slope, local relief, plus latitude and longitude.
      </P>

      <H2>Architecture and spatial validation</H2>
      <P>
        Terraformer is a four-level U-Net (32 to 256 channels) with four transformer layers bolted onto the 8 × 8 bottleneck so every part of a tile can attend to every other part. All told it’s about 5.2 million parameters.
      </P>
      <Pair
        a="Predicting 0–30 cm and 0–100 cm separately lets a model output less carbon in the top metre than in the top 30 cm, which is physically impossible."
        b="Instead, Terraformer predicts 0–30 cm first and then predicts a strictly positive increment on top for 0–100 cm. Deep stock can never come out smaller than shallow."
      />
      <H3>No cheating with nearby tiles</H3>
      <P>
        Neighbouring peatlands look almost identical. If you split tiles randomly into train and test sets, a model can score high just by memorizing nearby regions. To block that, we divided Canada into 154 blocks of 3° × 3° and ran five-fold cross-validation across blocks. Every validation score comes from regions the model never trained on.
      </P>
      <P>
        We trained with AdamW and a smooth L1 loss on log carbon stock (land pixels only) for 50 epochs, using random flips and rotations. One five-fold run took about 18 minutes on a Colab L4 GPU.
      </P>

      <H2>Results</H2>
      <P>
        We benchmarked Terraformer against a plain U-Net, a per-pixel LightGBM model, and a baseline that just predicts the training average (which scores R² −0.125).
      </P>
      <Figure n={4} caption="Pixel and tile-mean R² on held-out 3° blocks (five-fold cross-validation). Predicting the training mean scores below zero.">
        <LeaderboardFigure />
      </Figure>
      <P>
        Averaging Terraformer and LightGBM came out on top: pixel R² of 0.62 for 0–100 cm, tile-mean R² of 0.70, and a rank correlation of 0.88. Solo scores were close behind: Terraformer at 0.60, plain U-Net at 0.59, and LightGBM at 0.585. Across individual folds, scores ranged from 0.45 to 0.64 depending on which part of Canada was held out.
      </P>
      <Figure n={5} caption="Predicted vs target tile-mean carbon across all 2,791 sites, using only out-of-fold predictions. Log scales.">
        <ScatterFigure />
      </Figure>

      <H3>Location and terrain do most of the work</H3>
      <P>
        Running ablations gave a pretty humbling answer. On Landsat imagery alone, LightGBM scores 0.07 and Terraformer hits 0.20. Add terrain and both jump to around 0.31. Add latitude and longitude and they land near 0.60. In other words, where a peatland sits and how the land is shaped carry far more signal than what it looks like from space.
      </P>
      <Figure n={6} caption="The ablation. Each pair is the same input set given to both models; the gap on imagery alone is the transformer reading spatial context.">
        <AblationChart />
      </Figure>
      <Figure n={7} caption="LightGBM feature importance by gain, top 12 of 19 channels.">
        <ImportanceFigure />
      </Figure>
      <P>
        The one regime where the transformer clearly beats trees is spectral-only (0.20 vs 0.07), because it can read spatial patterns across the whole 16 km square instead of staring at one pixel at a time. Once you hand both models terrain and coordinates, the transformer adds only about 0.015 R² over a plain U-Net.
      </P>

      <H3>Good on tile averages, blurry inside</H3>
      <P>
        Both models nail a tile’s general carbon level, but within-tile R² sits around 0.10. Look at the held-out pairs below: the predictions match the overall tone of each square, while smoothing away most of the fine structure inside it.
      </P>
      <Figure n={8} caption="Six held-out sites, 0–100 cm. Target map on the left, Terraformer prediction on the right. Slate is open water.">
        <SamplesFigure />
      </Figure>

      <H2>Bugs we hit</H2>
      <List
        items={[
          <>One validation fold originally crashed to R² −1.02 because a handful of pixels produced runaway predictions. Clamping outputs just above the fold’s training maximum fixed it immediately.</>,
          <>Pulling imagery was painfully slow until we stopped listing storage directories and repeating catalog queries, which sped fetches up by about 6×.</>,
          <>Our original Earth Engine script had three quiet bugs: date filters dropped the last day of each window, sorting by NDVI wasn’t actually doing anything, and Landsat’s scale and offset weren’t applied before computing indices. Fixed all three.</>,
        ]}
      />

      <H2>What we haven’t checked yet</H2>
      <P>
        We didn’t do hyperparameter tuning, and each model only ran once with a single random seed, so ~0.01 R² gaps between runs could easily be noise. Also, the final model trained on every site scores 0.80 in-sample versus 0.60 out-of-fold. Always trust the 0.60.
      </P>
      <List
        items={[
          'More seasons of imagery, plus Sentinel-2.',
          'Climate layers.',
          'Training at Landsat’s native 30 m resolution instead of 250 m.',
          'Multiple seeds per model so we know which small gains are actually real.',
        ]}
      />
    </Article>
  )
}
