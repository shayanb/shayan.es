{%- assign a = site.data.index.art -%}
{%- assign sections = 'video,physical,swag,sticker' | split: ',' -%}
{%- assign names = 'Video art,Physical and mixed media,Swag,Stickers' | split: ',' -%}
{% for key in sections %}{% assign items = a[key] %}{% if items.size > 0 %}
### {{ names[forloop.index0] }}

{% for i in items -%}
- **{{ i.title }}** ({{ i.year }}{% if i.event %}, {{ i.event }}{% endif %}). {{ i.description | replace: '<br>', ' ' | strip_html | normalize_whitespace | truncate: 500 }}{% if i.video_url %} [Watch the video]({{ i.video_url | replace: '/embed/', '/watch?v=' | split: '?si=' | first }}).{% endif %}
{% endfor %}
{% endif %}{% endfor %}
