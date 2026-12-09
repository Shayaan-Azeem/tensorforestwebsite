import { Article, Figure, H2, H3, List, Numbers, P, Pair } from '@/components/article/article'
import { ImportanceFigure, LeaderboardFigure, MapFigure, SamplesFigure, ScatterFigure, TileWallFigure } from '@/components/article/figures'

export const metadata = { title: 'Predicting peatland carbon from space — TensorForest' }

export default function Page() {
  return (
    <Article
      title="Predicting peatland carbon from space"
      subtitle="2,791 sites across Canada"
      team={['Arnnav Kudale', 'Shayaan Azeem', 'Rohanth Marem']}
      lead={<TileWallFigure />}
      overview={
        <>
          Peatlands store a lot of carbon, most of it underground where no satellite can see. We built a model, the Terraformer, that predicts soil carbon at
          two depths from satellite imagery and terrain, and tested it only on parts of Canada it had never seen. This is how we built it and what it can and
          can’t do.
        </>
      }
    >
      <P>
        Our drone measures what’s above the ground. A lot of a landscape’s carbon is below it, and in peatlands most of it is. We wanted to know how well you can
        estimate that from data that covers the whole country, starting with Landsat imagery and elevation.
      </P>

      <H2>The atlas</H2>
      <P>
        We laid a 25 km grid over a map of Canada’s peatlands, which gave 5,589 candidate points in 70 strata, and kept about half of each stratum: 2,791 sites.
        Each site is a 16 km square, 64 × 64 pixels at about 250 m per pixel, with a soil-carbon stock at two depths, 0–30 cm and 0–100 cm.
      </P>
      <Numbers items={[['2,791', 'peatland sites, 16 km square each'], ['10.1M', 'land pixels'], ['65%', 'of the top metre’s carbon lies below 30 cm'], ['2.6×', 'median ratio of 0–100 cm to 0–30 cm stock']]} />
      <P>
        The first thing the atlas shows is how much is hidden. Across all sites, 65% of the carbon in the top metre sits deeper than 30 cm. The richest areas
        are northern Manitoba near 53°N, with a median of 59 kg C/m², and the lower Mackenzie valley near 66–67°N, with a median of 88.
      </P>
      <Figure n={1} wide caption="Every site, coloured by carbon on a log scale. Switch between the two depths and the model’s prediction. Hover a site to compare.">
        <MapFigure />
      </Figure>
      <H3>A caveat about the labels</H3>
      <P>
        These carbon values come from a national modelled soil-carbon map, not from soil cores. So our model learns to reproduce that map, not the ground truth
        beneath it. The units aren’t stated in the source data; we take them as kg C/m². Water is stored as zero, so we leave zeros out of every average; six
        tiles are entirely water.
      </P>

      <H2>The inputs</H2>
      <P>
        The plan was to pull Landsat 8 from Google Earth Engine. Earth Engine wasn’t available to us, so we used Microsoft’s Planetary Computer instead.
      </P>
      <P>
        For each site we took up to four of the least cloudy Landsat 8 scenes from mid-June to mid-September, 2015 to 2018, masked clouds, shadow and snow, and
        took the median. 2,784 of the 2,791 sites got four scenes, and 84% of pixels were clear.
      </P>
      <P>
        That gives 19 input channels: seven reflectance bands, four indices (NDVI, NDWI, NDMI and NBR), surface temperature, elevation from the 30 m Copernicus
        model, slope, local relief, and latitude and longitude.
      </P>

      <H2>The model</H2>
      <P>
        The Terraformer is a U-Net, a standard image-to-image network, with four levels from 32 to 256 channels. At the bottom, where the tile is compressed to
        an 8 × 8 grid, four transformer layers let every part of the tile look at every other part. It has about 5.2 million parameters.
      </P>
      <Pair
        a="Predicting each depth separately could give a deep stock smaller than the shallow one, which is impossible: the top metre includes the top 30 cm."
        b="So the model predicts the 0–30 cm stock and then a positive increment on top of it for 0–100 cm. The deeper number can’t come out smaller."
      />
      <H3>Testing on places it has never seen</H3>
      <P>
        Neighbouring sites look alike. If you test a model on sites next to the ones it trained on, it can score well just by remembering the region. So we
        cut Canada into 3° × 3° blocks, 154 of them, and split the blocks into five folds. Each model is trained on four folds and tested on the fifth, which is
        always somewhere it has never been.
      </P>
      <P>
        Training uses a smooth L1 loss on the log of the stock, over land pixels only, for 50 epochs, with flips and rotations as augmentation. A five-fold run
        took about 18 minutes on a Colab L4 GPU.
      </P>

      <H2>Results</H2>
      <P>
        We compared the Terraformer with a plain U-Net and with LightGBM, a gradient-boosted tree model that sees each pixel independently, and with simply
        predicting the training average.
      </P>
      <Figure n={2} caption="R² on unseen regions, five-fold cross-validation over 3° blocks. Pixel R² at each depth, and R² of each tile’s mean. Predicting the training average scores below zero.">
        <LeaderboardFigure />
      </Figure>
      <P>
        The best result came from averaging the Terraformer and LightGBM: R² 0.62 per pixel for the top metre, 0.70 for tile means, and a rank correlation of 0.88
        between predicted and actual tile means. Scores varied from 0.45 to 0.64 between folds, depending on which part of the country was held out.
      </P>
      <Figure n={3} caption="Predicted against measured tile-mean carbon for all 2,791 sites, each predicted by a model that never saw its region. Log scales.">
        <ScatterFigure />
      </Figure>

      <H3>What actually drives the predictions</H3>
      <P>
        Imagery alone is weak. With only the Landsat channels, LightGBM scores 0.07 and the Terraformer 0.20. Add terrain and both reach about 0.31. Add
        latitude and longitude and they jump to about 0.6. Most of the skill comes from where a site is and how the land is shaped, not from what it looks like.
      </P>
      <Figure n={4} caption="LightGBM feature importance (gain), top 12 of 19 inputs.">
        <ImportanceFigure />
      </Figure>
      <P>
        The one place the transformer earns its keep is with imagery alone: 0.20 against LightGBM’s 0.07, because it reads spatial patterns across the tile rather
        than one pixel at a time. With all inputs, it adds only about 0.015 over the plain U-Net.
      </P>

      <H3>Right level, wrong detail</H3>
      <P>
        The models get each tile’s overall level right but explain only about 10% of the variation inside a tile. In the held-out examples below, the predicted
        tiles have the right brightness but much less structure than the real ones.
      </P>
      <Figure n={5} caption="Six held-out sites, 0–100 cm. Each pair is measured on the left, predicted on the right. Slate is open water.">
        <SamplesFigure />
      </Figure>

      <H2>Things that went wrong</H2>
      <List
        items={[
          <>One fold first scored R² −1.02 because a few pixels got runaway predictions. Clamping outputs just above the largest value seen in that fold’s training data fixed it.</>,
          <>Fetching imagery was slow until we stopped listing storage directories and repeating catalog queries, which made it about six times faster.</>,
          <>In the original Earth Engine script, date filters silently dropped the last day of each window, sorting by NDVI did nothing, and Landsat’s scale and offset weren’t applied before computing indices. We fixed all three.</>,
        ]}
      />

      <H2>What we haven’t checked</H2>
      <P>
        We didn’t tune hyperparameters, and every model was trained once with one random seed, so differences of about 0.01 R² between models could be noise.
        The final model, trained on every site, scores 0.80 on data it has seen and 0.60 on regions it hasn’t; the second number is the honest one.
      </P>
      <List
        items={[
          'More seasons of imagery, and Sentinel-2.',
          'Climate layers.',
          'Landsat’s native 30 m resolution instead of 250 m.',
          'Several seeds per model, to know which differences are real.',
        ]}
      />
    </Article>
  )
}
