{% for e in site.data.index.podcasts -%}
{%- assign link = e.youtube_link | default: e.spotify_link | default: e.apple_podcast | default: e.soundcloud -%}
- {{ e.date }}, {{ e.channel }}: **{% if link and link != '' %}[{{ e.title | replace: '|', '/' }}]({{ link }}){% else %}{{ e.title | replace: '|', '/' }}{% endif %}**. {{ e.description | strip_html | normalize_whitespace | truncate: 260 }}
{% endfor %}
